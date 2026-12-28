-- Lock an editable invoice in one row update. The former draft -> review ->
-- locked sequence collided with the pending-adjustment AFTER trigger, which
-- also updates the period while the first transition is still running.

create or replace function public.recalculate_billing_period_amount()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_period_id uuid := coalesce(new.billing_period_id, old.billing_period_id);
begin
  -- Catalog snapshots update line metadata while the invoice row is being
  -- locked. They do not change money and must not recursively update the
  -- same billing-period tuple from inside its BEFORE trigger.
  if tg_op = 'UPDATE'
    and new.billing_period_id = old.billing_period_id
    and new.amount_cents = old.amount_cents
  then
    return new;
  end if;

  update public.billing_periods period
  set amount_due_cents = coalesce((
    select sum(item.amount_cents)
    from public.billing_line_items item
    where item.billing_period_id = target_period_id
  ), 0)
  where period.id = target_period_id;
  return coalesce(new, old);
end;
$$;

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
      (old.status = 'draft' and new.status in ('review', 'locked', 'void'))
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

create or replace function public.lock_family_billing_period(
  p_school_id uuid,
  p_billing_period_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_id uuid := auth.uid();
  period_row public.billing_periods%rowtype;
begin
  if actor_id is null or not public.has_school_capability(p_school_id,'school.billing.manage') then
    raise exception 'not_authorized';
  end if;

  select * into period_row
  from public.billing_periods
  where school_id = p_school_id and id = p_billing_period_id
  for update;
  if not found then raise exception 'billing_period_not_found'; end if;

  if period_row.status = 'locked' then return period_row.id; end if;
  if period_row.status not in ('draft', 'review') then
    raise exception 'billing_period_is_not_lockable';
  end if;

  update public.billing_periods
  set status = 'locked'
  where id = period_row.id;

  insert into public.audit_log (
    school_id, actor_profile_id, action, entity_type, entity_id, metadata
  ) values (
    p_school_id, actor_id, 'billing_period.locked', 'billing_period', period_row.id,
    jsonb_build_object('amount_due_cents', period_row.amount_due_cents, 'currency', period_row.currency)
  );
  return period_row.id;
end;
$$;

revoke all on function public.lock_family_billing_period(uuid, uuid) from public, anon;
grant execute on function public.lock_family_billing_period(uuid, uuid) to authenticated;

comment on function public.lock_family_billing_period(uuid, uuid) is
  'Capability-backed, idempotent, atomic transition from an editable invoice to an immutable locked invoice.';
