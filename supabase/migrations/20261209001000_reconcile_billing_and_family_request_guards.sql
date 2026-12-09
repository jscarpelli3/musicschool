-- Preserve manual settlement transitions alongside standing-authority billing,
-- and remove an ambiguous family-request variable reference found by db lint.

create or replace function public.guard_billing_period_transition()
returns trigger language plpgsql set search_path=''
as $$
declare
  line_count integer;
  mandate_transition boolean := coalesce(current_setting('app.mandate_collection', true), '') = 'on';
begin
  if old.status <> new.status then
    if (select auth.uid()) is not null and current_user not in ('postgres', 'service_role')
      and new.status in ('approved', 'collecting', 'paid', 'payment_failed')
    then
      raise exception 'This billing status is controlled by the approval or payment workflow';
    end if;

    if not (
      (old.status = 'draft' and new.status in ('review', 'void'))
      or (old.status = 'review' and new.status in ('draft', 'locked', 'void'))
      or (old.status = 'locked' and new.status in ('review', 'approval_pending', 'void'))
      or (old.status = 'locked' and new.status = 'approved' and mandate_transition)
      or (old.status = 'approval_pending' and new.status in ('review', 'approved', 'void'))
      or (old.status = 'approved' and new.status in ('collecting', 'paid', 'void'))
      or (old.status = 'collecting' and new.status in ('approved', 'paid', 'payment_failed'))
      or (old.status = 'payment_failed' and new.status in ('approved', 'collecting', 'paid', 'void'))
      or (old.status = 'paid' and new.status = 'approved')
    ) then
      raise exception 'Invalid billing period transition: % -> %', old.status, new.status;
    end if;

    if new.status = 'locked' then
      select count(*) into line_count from public.billing_line_items where billing_period_id = new.id;
      if line_count = 0 or new.amount_due_cents <= 0 then
        raise exception 'A billing period needs positive line items before locking';
      end if;
      new.locked_at := now();
    elsif new.status = 'approved' then
      if not mandate_transition and not exists (
        select 1 from public.billing_approval_requests approval
        where approval.billing_period_id = new.id
          and approval.approval_status = 'approved'
          and approval.amount_cents = new.amount_due_cents
      ) then
        raise exception 'An approved matching request is required';
      end if;
      new.approved_at := now();
    elsif new.status = 'paid' then
      new.paid_at := now();
    elsif new.status = 'void' then
      new.voided_at := now();
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.submit_client_lesson_change_request_with_note(
  p_lesson_event_id uuid,
  p_request_type text,
  p_requested_resolution text,
  p_request_note text default null
) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare
  preview jsonb;
  scenario_value text;
  clean_note text := nullif(trim(coalesce(p_request_note, '')), '');
  result jsonb;
  created_request_id uuid;
begin
  if clean_note is not null and length(clean_note) > 1000 then raise exception 'invalid_requester_details'; end if;
  if (p_request_type = 'cancellation' and p_requested_resolution not in ('cancel', 'reschedule', 'lesson_credit'))
    or (p_request_type = 'reschedule' and p_requested_resolution <> 'reschedule')
  then raise exception 'invalid_resolution'; end if;

  preview := public.preview_client_lesson_change_request(p_lesson_event_id, p_request_type);
  if preview->>'policy_version_id' is null then
    result := public.submit_client_lesson_change_without_policy(p_lesson_event_id, p_request_type, p_requested_resolution);
    created_request_id := (result->>'request_id')::uuid;
    if clean_note is not null and result->>'result' = 'submitted' then
      update public.lesson_change_requests set request_note = clean_note
        where id = created_request_id and requester_auth_user_id = auth.uid();
      update public.owner_notifications set message = message || ' Family note: ' || clean_note,
        metadata = metadata || jsonb_build_object('request_note', clean_note)
        where entity_type = 'lesson_change_request' and entity_id = created_request_id;
      update public.lesson_request_email_outbox set message_text = message_text || ' Family note: ' || clean_note
        where lesson_request_email_outbox.request_id = created_request_id;
      update public.domain_events set payload = payload || jsonb_build_object('request_note', clean_note)
        where entity_type = 'lesson_change_request' and entity_id = created_request_id
          and event_type = 'lesson_change_request.submitted';
      update public.audit_log set metadata = metadata || jsonb_build_object('request_note', clean_note)
        where entity_type = 'lesson_change_request' and entity_id = created_request_id
          and action = 'lesson_change_request.submitted';
    end if;
    return result || jsonb_build_object('request_note_recorded', clean_note is not null);
  end if;

  scenario_value := case p_request_type when 'reschedule' then 'student_reschedule' else 'student_cancellation' end;
  return public.submit_lesson_change_request_core(
    (preview->>'school_id')::uuid, p_lesson_event_id, p_request_type, p_requested_resolution,
    'family', scenario_value, auth.uid(), lower(trim(auth.jwt()->>'email')), clean_note, 'payer', 'family_portal'
  );
end;
$$;

revoke all on function public.submit_client_lesson_change_request_with_note(uuid,text,text,text) from public, anon;
grant execute on function public.submit_client_lesson_change_request_with_note(uuid,text,text,text) to authenticated;
