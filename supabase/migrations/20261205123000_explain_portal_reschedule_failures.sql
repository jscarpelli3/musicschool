create or replace function public.reschedule_client_portal_lesson_to_open_slot(p_lesson_event_id uuid,p_teacher_id uuid,p_starts_at timestamptz)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=auth.uid();event_row public.lesson_events%rowtype;selected record;previous_values jsonb;new_values jsonb;
begin
  if actor is null or auth.role()<>'authenticated' or public.current_client_portal_access_state()<>'ready'
    then raise exception 'portal_access_denied' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_lesson_event_id::text,0));
  select event.* into event_row from public.lesson_events event
  join public.billing_account_students mapping on mapping.school_id=event.school_id and mapping.student_id=event.student_id
  join public.payer_portal_authorizations portal_auth on portal_auth.school_id=mapping.school_id and portal_auth.billing_account_id=mapping.billing_account_id
  where event.id=p_lesson_event_id and portal_auth.normalized_email=lower(nullif(trim(auth.jwt()->>'email'),'')) for update of event;
  if not found then raise exception 'portal_access_denied' using errcode='42501';end if;
  if event_row.status<>'scheduled' or event_row.starts_at<=now() then raise exception 'lesson_status_changed';end if;
  if not event_row.reschedule_allowed then
    raise exception 'lesson_reschedule_blocked: %',coalesce(nullif(trim(event_row.reschedule_blocked_reason),''),'Contact the school to change this lesson.');
  end if;
  select slot.* into selected from public.get_client_portal_reschedule_slots(p_lesson_event_id) slot
  where slot.teacher_id=p_teacher_id and slot.starts_at=p_starts_at limit 1;
  if not found then raise exception 'slot_no_longer_available';end if;
  previous_values:=jsonb_build_object('teacher_id',event_row.teacher_id,'place_id',event_row.place_id,'starts_at',event_row.starts_at,'ends_at',event_row.ends_at);
  new_values:=jsonb_build_object('teacher_id',selected.teacher_id,'place_id',event_row.place_id,'starts_at',selected.starts_at,'ends_at',selected.ends_at);
  perform set_config('app.reschedule_reason_code','family_request',true);
  perform set_config('app.reschedule_reason_detail','',true);
  update public.lesson_events set teacher_id=selected.teacher_id,starts_at=selected.starts_at,ends_at=selected.ends_at,
    is_series_exception=true,exception_reason='Rescheduled: Family requested another time' where id=event_row.id;
  insert into public.lesson_event_changes(school_id,lesson_event_id,change_type,previous_values,new_values,actor_profile_id,actor_role,source,reason,policy_result,counted_toward_self_service_limit)
  values(event_row.school_id,event_row.id,'rescheduled',previous_values,new_values,actor,'payer','client_portal','Family requested another time','payer_selected_open_slot',true);
  insert into public.domain_events(school_id,event_type,entity_type,entity_id,actor_profile_id,actor_role,source,payload)
  values(event_row.school_id,'lesson.rescheduled','lesson_event',event_row.id,actor,'payer','client_portal',jsonb_build_object('origin_kind','family','previous',previous_values,'current',new_values,'policy_result','payer_selected_open_slot'));
  insert into public.audit_log(school_id,actor_profile_id,action,entity_type,entity_id,metadata)
  values(event_row.school_id,actor,'lesson.rescheduled','lesson_event',event_row.id,jsonb_build_object('origin_kind','family','interaction_channel','client_portal','teacher_changed',event_row.teacher_id<>selected.teacher_id));
  return jsonb_build_object('lesson_event_id',event_row.id,'teacher_id',selected.teacher_id,'teacher_name',selected.teacher_name,'starts_at',selected.starts_at,'ends_at',selected.ends_at);
end $$;
revoke all on function public.reschedule_client_portal_lesson_to_open_slot(uuid,uuid,timestamptz) from public,anon;
grant execute on function public.reschedule_client_portal_lesson_to_open_slot(uuid,uuid,timestamptz) to authenticated;

do $$ begin
  if position('lesson_status_changed' in pg_get_functiondef('public.reschedule_client_portal_lesson_to_open_slot(uuid,uuid,timestamptz)'::regprocedure))=0
    or position('reschedule_blocked_reason' in pg_get_functiondef('public.reschedule_client_portal_lesson_to_open_slot(uuid,uuid,timestamptz)'::regprocedure))=0
  then raise exception 'portal reschedule failure states are incomplete';end if;
end $$;
