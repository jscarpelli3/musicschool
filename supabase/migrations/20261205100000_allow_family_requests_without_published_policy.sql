alter table public.lesson_change_requests alter column policy_version_id drop not null;
alter table public.lesson_change_requests alter column policy_outcome_id drop not null;

create or replace function public.set_lesson_change_request_policy_outcome()
returns trigger language plpgsql set search_path='' as $$
declare expected_outcome_id uuid;
begin
  if new.policy_version_id is null then
    if new.policy_outcome_id is not null then raise exception 'request_policy_outcome_without_policy'; end if;
    return new;
  end if;
  select outcome.id into expected_outcome_id from public.cancellation_policy_outcomes outcome
  where outcome.school_id=new.school_id and outcome.policy_version_id=new.policy_version_id
    and outcome.scenario=new.scenario and outcome.timing_bucket=case
      when new.scenario in('teacher_cancellation','school_cancellation','student_no_show') then 'not_applicable'
      when new.within_policy_window then 'timely' else 'late' end;
  if expected_outcome_id is null then raise exception 'scenario_policy_outcome_unavailable'; end if;
  if new.policy_outcome_id is not null and new.policy_outcome_id<>expected_outcome_id then raise exception 'request_policy_outcome_mismatch'; end if;
  new.policy_outcome_id:=expected_outcome_id;
  return new;
end $$;

create function public.submit_client_lesson_change_without_policy(
  p_lesson_event_id uuid,p_request_type text,p_requested_resolution text
) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare actor uuid:=auth.uid(); actor_email text:=lower(nullif(trim(auth.jwt()->>'email'),'')); event_row public.lesson_events%rowtype;
  account_id uuid; request_row public.lesson_change_requests%rowtype; accounting text; scenario_value text; recipient record;
  title_text text; message_text text;
begin
  if actor is null or auth.role()<>'authenticated' or public.current_client_portal_access_state()<>'ready' then raise exception 'portal_access_denied' using errcode='42501';end if;
  if (p_request_type='cancellation' and p_requested_resolution not in('cancel','reschedule','lesson_credit'))
    or (p_request_type='reschedule' and p_requested_resolution<>'reschedule') then raise exception 'invalid_resolution';end if;
  select event.* into event_row from public.lesson_events event
  join public.billing_account_students mapping on mapping.school_id=event.school_id and mapping.student_id=event.student_id
  join public.payer_portal_authorizations portal_auth on portal_auth.school_id=mapping.school_id and portal_auth.billing_account_id=mapping.billing_account_id
  where event.id=p_lesson_event_id and event.status='scheduled' and portal_auth.normalized_email=actor_email for update of event;
  if not found then raise exception 'lesson_not_available' using errcode='42501';end if;
  select mapping.billing_account_id into account_id from public.billing_account_students mapping
  join public.payer_portal_authorizations portal_auth on portal_auth.school_id=mapping.school_id and portal_auth.billing_account_id=mapping.billing_account_id
  where mapping.school_id=event_row.school_id and mapping.student_id=event_row.student_id and portal_auth.normalized_email=actor_email limit 1;
  if exists(select 1 from public.school_policy_versions version join public.school_policies policy on policy.id=version.policy_id
    where policy.school_id=event_row.school_id and policy.kind='cancellation' and policy.status='active' and version.published_at is not null
      and coalesce(version.effective_from,version.published_at)<=event_row.starts_at) then raise exception 'published_policy_available';end if;
  scenario_value:=case when p_request_type='reschedule' then 'student_reschedule' else 'student_cancellation' end;
  select * into request_row from public.lesson_change_requests request where request.school_id=event_row.school_id
    and request.lesson_event_id=event_row.id and request.scenario=scenario_value and request.status in('pending','in_progress') order by request.requested_at desc limit 1;
  if found then return jsonb_build_object('request_id',request_row.id,'result','already_'||request_row.status,'requested_at',request_row.requested_at);end if;
  select case when bool_or(period.status='paid') then 'paid' when bool_or(period.status in('approved','collecting','payment_failed')) then 'approved'
    when bool_or(period.status in('locked','approval_pending')) then 'locked' when bool_or(period.status in('draft','review')) then 'draft' else 'unaccounted' end into accounting
  from public.billing_line_items item join public.billing_periods period on period.id=item.billing_period_id
  where item.school_id=event_row.school_id and item.source_type='lesson' and item.source_id=event_row.id;
  insert into public.lesson_change_requests(school_id,billing_account_id,lesson_event_id,request_type,requested_resolution,status,
    requester_auth_user_id,requester_email,policy_version_id,policy_outcome_id,cutoff_hours,within_policy_window,policy_disposition,
    policy_guidance,lesson_starts_at_snapshot,accounting_state,origin_kind,scenario)
  values(event_row.school_id,account_id,event_row.id,p_request_type,p_requested_resolution,'pending',actor,actor_email,null,null,0,false,
    'owner_review','No published cancellation policy applies. The school will review this request directly.',event_row.starts_at,
    coalesce(accounting,'unaccounted'),'family',scenario_value) returning * into request_row;
  title_text:=case when p_request_type='reschedule' then 'Lesson reschedule needs review' else 'Lesson cancellation needs review' end;
  message_text:='A family requested a lesson change. No published cancellation policy applies, so the lesson and billing remain unchanged until the school responds.';
  for recipient in select member.profile_id,profile.email,member.role from public.school_members member join public.profiles profile on profile.id=member.profile_id
    where member.school_id=event_row.school_id and member.status='active' and member.role in('owner','admin')
    union select person.profile_id,person.email,'teacher' from public.people person where person.school_id=event_row.school_id and person.id=event_row.teacher_id and person.status='active'
  loop
    if recipient.profile_id is not null then insert into public.owner_notifications(school_id,recipient_profile_id,kind,title,message,href,dedupe_key,entity_type,entity_id,metadata)
      values(event_row.school_id,recipient.profile_id,'lesson_change_requested',title_text,message_text,'/schools/'||event_row.school_id||'/approvals?request='||request_row.id,
      'lesson-request:'||request_row.id,'lesson_change_request',request_row.id,jsonb_build_object('lesson_event_id',event_row.id,'origin_kind','family','scenario',scenario_value,'policy_status','unpublished'))
      on conflict(recipient_profile_id,dedupe_key) do nothing;end if;
    if nullif(lower(trim(recipient.email)),'') is not null then insert into public.lesson_request_email_outbox(school_id,request_id,recipient_kind,recipient_email,subject,message_text,idempotency_key)
      values(event_row.school_id,request_row.id,recipient.role,lower(trim(recipient.email)),title_text,message_text,'lesson-request/'||request_row.id||'/'||lower(trim(recipient.email))) on conflict(idempotency_key) do nothing;end if;
  end loop;
  insert into public.lesson_request_email_outbox(school_id,request_id,recipient_kind,recipient_email,subject,message_text,idempotency_key)
  values(event_row.school_id,request_row.id,'requester',actor_email,'Your lesson change was recorded',message_text||' The school will notify you when it is resolved.',
    'lesson-request/'||request_row.id||'/requester') on conflict(idempotency_key) do nothing;
  insert into public.domain_events(school_id,event_type,entity_type,entity_id,actor_profile_id,actor_role,source,payload)
  values(event_row.school_id,'lesson_change_request.submitted','lesson_change_request',request_row.id,actor,'payer','family_portal',
    jsonb_build_object('lesson_event_id',event_row.id,'origin_kind','family','scenario',scenario_value,'policy_status','unpublished','accounting_state',coalesce(accounting,'unaccounted')));
  insert into public.audit_log(school_id,actor_profile_id,action,entity_type,entity_id,metadata)
  values(event_row.school_id,actor,'lesson_change_request.submitted','lesson_change_request',request_row.id,
    jsonb_build_object('lesson_event_id',event_row.id,'origin_kind','family','scenario',scenario_value,'policy_status','unpublished'));
  return jsonb_build_object('request_id',request_row.id,'result','submitted','requested_at',request_row.requested_at,'accounting_state',request_row.accounting_state,'policy_status','unpublished');
end $$;
revoke all on function public.submit_client_lesson_change_without_policy(uuid,text,text) from public,anon;
grant execute on function public.submit_client_lesson_change_without_policy(uuid,text,text) to authenticated;

do $$ begin
  if has_function_privilege('anon','public.submit_client_lesson_change_without_policy(uuid,text,text)','EXECUTE')
    or not has_function_privilege('authenticated','public.submit_client_lesson_change_without_policy(uuid,text,text)','EXECUTE')
  then raise exception 'unpublished-policy request grants are incorrect';end if;
end $$;
