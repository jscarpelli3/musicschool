create or replace function public.preview_client_lesson_change_policy_base(p_lesson_event_id uuid,p_request_type text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare event_row record; policy_row record; cutoff integer; within_window boolean; accounting text;
begin
  if auth.role()<>'authenticated' or public.current_client_portal_access_state()<>'ready'
    or p_request_type not in('cancellation','reschedule') then raise exception 'portal_access_denied' using errcode='42501';end if;
  select event.*,mapping.billing_account_id into event_row from public.lesson_events event
  join public.billing_account_students mapping on mapping.school_id=event.school_id and mapping.student_id=event.student_id
  join public.payer_portal_authorizations portal_auth on portal_auth.school_id=mapping.school_id and portal_auth.billing_account_id=mapping.billing_account_id
  where event.id=p_lesson_event_id and event.status='scheduled' and portal_auth.normalized_email=lower(nullif(trim(auth.jwt()->>'email'),''));
  if not found then raise exception 'lesson_not_available' using errcode='42501';end if;
  select version.id,rules.student_cancel_cutoff_hours,rules.student_reschedule_cutoff_hours,
    rules.timely_cancel_disposition,rules.late_cancel_disposition,rules.timely_request_guidance,rules.late_request_guidance,
    rules.late_lesson_resolution,rules.late_reschedule_fee_cents,rules.replacement_window_days,rules.must_keep_assigned_teacher
  into policy_row from public.school_policies policy
  join public.school_policy_versions version on version.school_id=policy.school_id and version.policy_id=policy.id
  join public.cancellation_policy_rules rules on rules.policy_version_id=version.id
  where policy.school_id=event_row.school_id and policy.kind='cancellation' and policy.status='active'
    and policy.id=coalesce((select selection.policy_id from public.service_product_policy_selections selection
      where selection.school_id=event_row.school_id and selection.product_id=event_row.product_id and selection.policy_kind='cancellation' and not selection.use_school_default),
      (select default_policy.id from public.school_policies default_policy where default_policy.school_id=event_row.school_id
        and default_policy.kind='cancellation' and default_policy.status='active' and default_policy.is_default))
    and version.published_at is not null and coalesce(version.effective_from,version.published_at)<=event_row.starts_at
  order by coalesce(version.effective_from,version.published_at) desc,version.version_number desc limit 1;
  select case when bool_or(period.status='paid') then 'paid' when bool_or(period.status in('approved','collecting','payment_failed')) then 'approved'
    when bool_or(period.status in('locked','approval_pending')) then 'locked' when bool_or(period.status in('draft','review')) then 'draft' else 'unaccounted' end into accounting
  from public.billing_line_items item join public.billing_periods period on period.id=item.billing_period_id
  where item.school_id=event_row.school_id and item.source_type='lesson' and item.source_id=event_row.id;
  if policy_row.id is null then
    return jsonb_build_object('lesson_id',event_row.id,'school_id',event_row.school_id,'billing_account_id',event_row.billing_account_id,
      'request_type',p_request_type,'lesson_starts_at',event_row.starts_at,'policy_version_id',null,'policy_available',false,
      'cutoff_hours',0,'within_policy_window',false,'policy_disposition','owner_review',
      'policy_guidance','No published cancellation policy applies. The school will review your request directly.',
      'late_lesson_resolution',null,'late_reschedule_fee_cents',0,'replacement_window_days',null,
      'must_keep_assigned_teacher',false,'accounting_state',coalesce(accounting,'unaccounted'));
  end if;
  cutoff:=case when p_request_type='cancellation' then policy_row.student_cancel_cutoff_hours else policy_row.student_reschedule_cutoff_hours end;
  within_window:=now()<=event_row.starts_at-(cutoff*interval '1 hour');
  return jsonb_build_object('lesson_id',event_row.id,'school_id',event_row.school_id,'billing_account_id',event_row.billing_account_id,
    'request_type',p_request_type,'lesson_starts_at',event_row.starts_at,'policy_version_id',policy_row.id,'policy_available',true,
    'cutoff_hours',cutoff,'within_policy_window',within_window,
    'policy_disposition',case when within_window then policy_row.timely_cancel_disposition else policy_row.late_cancel_disposition end,
    'policy_guidance',case when within_window then policy_row.timely_request_guidance else policy_row.late_request_guidance end,
    'late_lesson_resolution',case when within_window then null else policy_row.late_lesson_resolution end,
    'late_reschedule_fee_cents',case when within_window then 0 else policy_row.late_reschedule_fee_cents end,
    'replacement_window_days',case when within_window then null else policy_row.replacement_window_days end,
    'must_keep_assigned_teacher',policy_row.must_keep_assigned_teacher,'accounting_state',coalesce(accounting,'unaccounted'));
end $$;
revoke all on function public.preview_client_lesson_change_policy_base(uuid,text) from public,anon,authenticated;

create or replace function public.submit_client_lesson_change_request(p_lesson_event_id uuid,p_request_type text,p_requested_resolution text)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare preview jsonb;scenario_value text;
begin
  if (p_request_type='cancellation' and p_requested_resolution not in('cancel','reschedule','lesson_credit'))
    or (p_request_type='reschedule' and p_requested_resolution<>'reschedule') then raise exception 'invalid_resolution';end if;
  preview:=public.preview_client_lesson_change_request(p_lesson_event_id,p_request_type);
  if preview->>'policy_version_id' is null then
    return public.submit_client_lesson_change_without_policy(p_lesson_event_id,p_request_type,p_requested_resolution);
  end if;
  scenario_value:=case p_request_type when 'reschedule' then 'student_reschedule' else 'student_cancellation' end;
  return public.submit_lesson_change_request_core((preview->>'school_id')::uuid,p_lesson_event_id,p_request_type,p_requested_resolution,
    'family',scenario_value,auth.uid(),lower(trim(auth.jwt()->>'email')),null,'payer','family_portal');
end $$;
revoke all on function public.submit_client_lesson_change_request(uuid,text,text) from public,anon;
grant execute on function public.submit_client_lesson_change_request(uuid,text,text) to authenticated;

revoke execute on function public.submit_client_lesson_change_without_policy(uuid,text,text) from authenticated;

do $$ begin
  if position('policy_available' in pg_get_functiondef('public.preview_client_lesson_change_policy_base(uuid,text)'::regprocedure))=0
    or position('submit_client_lesson_change_without_policy' in pg_get_functiondef('public.submit_client_lesson_change_request(uuid,text,text)'::regprocedure))=0
    or has_function_privilege('authenticated','public.submit_client_lesson_change_without_policy(uuid,text,text)','EXECUTE')
  then raise exception 'optional policy evaluation is not correctly encapsulated';end if;
end $$;
