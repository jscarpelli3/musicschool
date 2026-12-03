create function public.get_client_portal_reschedule_slots(p_lesson_event_id uuid)
returns table(teacher_id uuid,teacher_name text,starts_at timestamptz,ends_at timestamptz)
language sql stable security definer set search_path='' as $$
  with authorized_lesson as (
    select event.*,school.timezone,(event.ends_at-event.starts_at) duration
    from public.lesson_events event
    join public.schools school on school.id=event.school_id
    join public.billing_account_students mapping on mapping.school_id=event.school_id and mapping.student_id=event.student_id
    join public.payer_portal_authorizations portal_auth on portal_auth.school_id=mapping.school_id and portal_auth.billing_account_id=mapping.billing_account_id
    where auth.role()='authenticated' and public.current_client_portal_access_state()='ready'
      and portal_auth.normalized_email=lower(nullif(trim(auth.jwt()->>'email'),''))
      and event.id=p_lesson_event_id and event.status='scheduled' and event.starts_at>now() and event.reschedule_allowed
    limit 1
  ), candidate as (
    select lesson.id lesson_id,lesson.school_id,lesson.student_id,lesson.teacher_id original_teacher_id,
      teacher.person_id teacher_id,
      concat_ws(' ',coalesce(nullif(trim(person.preferred_name),''),person.first_name),person.last_name) teacher_name,
      local_slot at time zone lesson.timezone starts_at,
      (local_slot+lesson.duration) at time zone lesson.timezone ends_at
    from authorized_lesson lesson
    join public.teacher_availability_rules rule on rule.school_id=lesson.school_id
    join public.teachers teacher on teacher.school_id=rule.school_id and teacher.person_id=rule.teacher_id
    join public.people person on person.school_id=teacher.school_id and person.id=teacher.person_id and person.status='active'
    cross join lateral generate_series(current_date,current_date+60,interval '1 day') calendar(day)
    cross join lateral generate_series(calendar.day+rule.start_time,calendar.day+rule.end_time-lesson.duration,interval '15 minutes') slots(local_slot)
    where rule.weekday=extract(dow from calendar.day)::integer
      and rule.effective_from<=calendar.day and (rule.effective_until is null or rule.effective_until>=calendar.day)
      and (lesson.instrument_id is null or exists(select 1 from public.teacher_instruments mapping where mapping.school_id=lesson.school_id and mapping.teacher_id=teacher.person_id and mapping.instrument_id=lesson.instrument_id))
  )
  select distinct candidate.teacher_id,candidate.teacher_name,candidate.starts_at,candidate.ends_at
  from candidate
  where candidate.starts_at>now()+interval '1 hour'
    and not exists(select 1 from public.lesson_events busy where busy.school_id=candidate.school_id and busy.id<>candidate.lesson_id
      and busy.teacher_id=candidate.teacher_id and busy.status not in('cancelled','rescheduled')
      and tstzrange(busy.starts_at,busy.ends_at,'[)')&&tstzrange(candidate.starts_at,candidate.ends_at,'[)'))
    and not exists(select 1 from public.lesson_events busy where busy.school_id=candidate.school_id and busy.id<>candidate.lesson_id
      and busy.student_id=candidate.student_id and busy.status not in('cancelled','rescheduled')
      and tstzrange(busy.starts_at,busy.ends_at,'[)')&&tstzrange(candidate.starts_at,candidate.ends_at,'[)'))
  order by candidate.starts_at,candidate.teacher_name
  limit 80;
$$;

create function public.reschedule_client_portal_lesson_to_open_slot(p_lesson_event_id uuid,p_teacher_id uuid,p_starts_at timestamptz)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=auth.uid(); event_row public.lesson_events%rowtype; selected record; previous_values jsonb; new_values jsonb;
begin
  if actor is null or auth.role()<>'authenticated' or public.current_client_portal_access_state()<>'ready' then raise exception 'portal_access_denied' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_lesson_event_id::text,0));
  select event.* into event_row from public.lesson_events event
  join public.billing_account_students mapping on mapping.school_id=event.school_id and mapping.student_id=event.student_id
  join public.payer_portal_authorizations portal_auth on portal_auth.school_id=mapping.school_id and portal_auth.billing_account_id=mapping.billing_account_id
  where event.id=p_lesson_event_id and portal_auth.normalized_email=lower(nullif(trim(auth.jwt()->>'email'),'')) for update of event;
  if not found then raise exception 'lesson_not_available' using errcode='42501'; end if;
  select slot.* into selected from public.get_client_portal_reschedule_slots(p_lesson_event_id) slot
  where slot.teacher_id=p_teacher_id and slot.starts_at=p_starts_at limit 1;
  if not found then raise exception 'slot_no_longer_available'; end if;
  previous_values:=jsonb_build_object('teacher_id',event_row.teacher_id,'place_id',event_row.place_id,'starts_at',event_row.starts_at,'ends_at',event_row.ends_at);
  new_values:=jsonb_build_object('teacher_id',selected.teacher_id,'place_id',event_row.place_id,'starts_at',selected.starts_at,'ends_at',selected.ends_at);
  update public.lesson_events set teacher_id=selected.teacher_id,starts_at=selected.starts_at,ends_at=selected.ends_at,
    is_series_exception=true,exception_reason='Rescheduled by payer to an available teacher time' where id=event_row.id;
  insert into public.lesson_event_changes(school_id,lesson_event_id,change_type,previous_values,new_values,actor_profile_id,actor_role,source,reason,policy_result,counted_toward_self_service_limit)
  values(event_row.school_id,event_row.id,'rescheduled',previous_values,new_values,actor,'payer','client_portal','Selected an available teacher time','payer_selected_open_slot',true);
  insert into public.domain_events(school_id,event_type,entity_type,entity_id,actor_profile_id,actor_role,source,payload)
  values(event_row.school_id,'lesson.rescheduled','lesson_event',event_row.id,actor,'payer','client_portal',jsonb_build_object('origin_kind','family','previous',previous_values,'current',new_values,'policy_result','payer_selected_open_slot'));
  insert into public.audit_log(school_id,actor_profile_id,action,entity_type,entity_id,metadata)
  values(event_row.school_id,actor,'lesson.rescheduled','lesson_event',event_row.id,jsonb_build_object('origin_kind','family','interaction_channel','client_portal','teacher_changed',event_row.teacher_id<>selected.teacher_id));
  return jsonb_build_object('lesson_event_id',event_row.id,'teacher_id',selected.teacher_id,'teacher_name',selected.teacher_name,'starts_at',selected.starts_at,'ends_at',selected.ends_at);
end $$;

revoke all on function public.get_client_portal_reschedule_slots(uuid),public.reschedule_client_portal_lesson_to_open_slot(uuid,uuid,timestamptz) from public,anon;
grant execute on function public.get_client_portal_reschedule_slots(uuid),public.reschedule_client_portal_lesson_to_open_slot(uuid,uuid,timestamptz) to authenticated;

comment on function public.get_client_portal_reschedule_slots(uuid) is 'Returns conflict-free slots from every instrument-compatible active teacher availability block for a portal-authorized lesson.';
comment on function public.reschedule_client_portal_lesson_to_open_slot(uuid,uuid,timestamptz) is 'Moves a portal-authorized lesson only to a currently valid open teacher-availability slot.';

create function public.update_payer_record(
  p_school_id uuid,p_billing_account_id uuid,p_account_name text,p_first_name text,p_last_name text,p_email text,p_phone text
) returns integer language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();account_row public.billing_accounts%rowtype;person_row public.people%rowtype;request_row public.billing_approval_requests%rowtype;
  normalized_email text:=lower(trim(p_email));cancelled_count integer:=0;
begin
  if actor is null or not public.has_school_capability(p_school_id,'school.billing.manage') then raise exception 'not_authorized';end if;
  if length(trim(coalesce(p_first_name,'')||' '||coalesce(p_last_name,''))) not between 1 and 161
    or length(trim(coalesce(p_first_name,'')))>80 or length(trim(coalesce(p_last_name,'')))>80
    or length(trim(p_account_name)) not between 1 and 120
    or normalized_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or length(normalized_email)>320
    or (length(trim(p_phone))<>0 and length(trim(p_phone)) not between 8 and 24) then raise exception 'invalid_payer_details';end if;
  select * into account_row from public.billing_accounts where school_id=p_school_id and id=p_billing_account_id for update;
  if not found then raise exception 'billing_account_not_found';end if;
  select * into person_row from public.people where school_id=p_school_id and id=account_row.billing_contact_person_id for update;
  if not found then raise exception 'billing_contact_not_found';end if;
  if lower(coalesce(trim(person_row.email),''))<>normalized_email then
    for request_row in select * from public.billing_approval_requests request where request.school_id=p_school_id and request.billing_account_id=p_billing_account_id and request.approval_status='pending' order by request.created_at for update loop
      update public.billing_approval_requests set approval_status='cancelled',cancelled_at=now() where id=request_row.id;
      insert into public.billing_approval_events(school_id,approval_request_id,event_type,channel,evidence)
      values(p_school_id,request_row.id,'cancelled','system',jsonb_build_object('reason','payer_email_changed','billing_period_id',request_row.billing_period_id,'request_version',request_row.request_version));
      cancelled_count:=cancelled_count+1;
    end loop;
  end if;
  update public.people set first_name=trim(coalesce(p_first_name,'')),last_name=trim(coalesce(p_last_name,'')),email=normalized_email,phone=trim(p_phone)
  where school_id=p_school_id and id=account_row.billing_contact_person_id;
  update public.billing_accounts set name=trim(p_account_name) where school_id=p_school_id and id=p_billing_account_id;
  insert into public.audit_log(school_id,actor_profile_id,action,entity_type,entity_id,metadata)
  values(p_school_id,actor,'school.payer_record_updated','billing_account',p_billing_account_id,jsonb_build_object('billing_contact_person_id',account_row.billing_contact_person_id,'email_changed',lower(coalesce(trim(person_row.email),''))<>normalized_email,'pending_requests_cancelled',cancelled_count));
  return cancelled_count;
end $$;
revoke all on function public.update_payer_record(uuid,uuid,text,text,text,text,text) from public,anon;
grant execute on function public.update_payer_record(uuid,uuid,text,text,text,text,text) to authenticated;
