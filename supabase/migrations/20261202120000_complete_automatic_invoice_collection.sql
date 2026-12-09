-- Complete standing-authority collection: system notices, notice waiting, and
-- an atomic automatic charge reservation. Exact approvals remain unchanged.

alter table public.payment_attempts
  add column collection_mandate_id uuid,
  add constraint payment_attempts_collection_mandate_fkey
    foreign key (school_id, collection_mandate_id)
    references public.billing_collection_mandates(school_id, id) on delete restrict,
  add constraint payment_attempts_one_authority_check
    check (num_nonnulls(approval_request_id, collection_mandate_id) = 1);

alter table public.payment_attempts alter column created_by drop not null;
alter table public.billing_statement_notice_deliveries alter column created_by drop not null;

create index payment_attempts_mandate_created_idx
  on public.payment_attempts(collection_mandate_id, created_at)
  where collection_mandate_id is not null;

create or replace function public.validate_payment_attempt()
returns trigger language plpgsql set search_path=''
as $$
declare
  target_period public.billing_periods%rowtype;
  target_connection public.school_payment_connections%rowtype;
  target_method public.billing_payment_methods%rowtype;
  target_approval public.billing_approval_requests%rowtype;
  target_mandate public.billing_collection_mandates%rowtype;
  notice_row public.billing_statement_notice_deliveries%rowtype;
  missing_categories text[];
  already_reserved bigint;
begin
  if tg_op='UPDATE' and (
    new.school_id<>old.school_id or new.billing_account_id<>old.billing_account_id
    or new.billing_period_id<>old.billing_period_id or new.payment_connection_id<>old.payment_connection_id
    or new.provider_customer_id<>old.provider_customer_id
    or new.payment_method_id is distinct from old.payment_method_id
    or new.approval_request_id is distinct from old.approval_request_id
    or new.collection_mandate_id is distinct from old.collection_mandate_id
    or new.amount_cents<>old.amount_cents or new.currency<>old.currency
    or new.idempotency_key<>old.idempotency_key
  ) then raise exception 'Payment attempt scope and amount are immutable'; end if;

  if tg_op='UPDATE' then
    if old.provider_payment_intent_id is not null and new.provider_payment_intent_id is distinct from old.provider_payment_intent_id
      then raise exception 'Provider payment intent reference is immutable once set'; end if;
    if old.status<>new.status and not (
      (old.status='created' and new.status in ('submitted','failed','cancelled'))
      or (old.status='submitted' and new.status in ('processing','requires_action','succeeded','failed','cancelled'))
      or (old.status='processing' and new.status in ('requires_action','succeeded','failed'))
      or (old.status='requires_action' and new.status in ('submitted','processing','succeeded','failed','cancelled'))
    ) then raise exception 'Invalid payment attempt transition: % -> %',old.status,new.status; end if;
    if new.status='submitted' and old.status<>'submitted' then new.submitted_at:=now(); end if;
    if new.status='succeeded' and old.status<>'succeeded' then new.succeeded_at:=now(); end if;
    if new.status='failed' and old.status<>'failed' then new.failed_at:=now(); end if;
    return new;
  end if;

  if num_nonnulls(new.approval_request_id,new.collection_mandate_id)<>1 then
    raise exception 'Exactly one collection authority is required';
  end if;
  select * into target_period from public.billing_periods where id=new.billing_period_id;
  if target_period.status not in ('approved','collecting','payment_failed')
    or new.amount_cents<>target_period.amount_due_cents or new.currency<>target_period.currency
    then raise exception 'Payment attempt must match an approved billing period'; end if;
  select * into target_connection from public.school_payment_connections where id=new.payment_connection_id;
  if target_connection.status<>'enabled' or not target_connection.charges_enabled
    then raise exception 'Payment connection is not enabled for charges'; end if;

  if new.approval_request_id is not null then
    select * into target_approval from public.billing_approval_requests where id=new.approval_request_id;
    if target_approval.approval_status<>'approved' or target_approval.billing_period_id<>new.billing_period_id
      or target_approval.amount_cents<>new.amount_cents then raise exception 'Payment attempt approval does not match the billing period'; end if;
  else
    select * into target_mandate from public.billing_collection_mandates where id=new.collection_mandate_id;
    if target_mandate.status<>'active' or target_mandate.school_id<>new.school_id
      or target_mandate.billing_account_id<>new.billing_account_id
      or target_mandate.payment_method_id is distinct from new.payment_method_id
      then raise exception 'Automatic payment authority no longer matches this invoice'; end if;
    select * into notice_row from public.billing_statement_notice_deliveries notice
      where notice.billing_period_id=new.billing_period_id and notice.mandate_id=target_mandate.id
        and notice.status='delivered' and notice.delivered_at is not null
        and notice.amount_cents=new.amount_cents and notice.currency=new.currency
        and notice.statement_sha256=public.billing_statement_fingerprint(new.billing_period_id)
        and notice.delivered_at+make_interval(days=>notice.notice_days)<=now()
      order by notice.created_at desc limit 1;
    if not found then raise exception 'Delivered advance notice is required'; end if;
    select coalesce(array_agg(distinct item.charge_category_code),'{}'::text[]) into missing_categories
      from public.billing_line_items item where item.billing_period_id=new.billing_period_id and item.amount_cents>0
        and not(item.charge_category_code=any(target_mandate.permitted_charge_categories));
    if cardinality(missing_categories)>0 then raise exception 'Automatic payment scope was exceeded'; end if;
    select coalesce(sum(attempt.amount_cents),0) into already_reserved from public.payment_attempts attempt
      where attempt.collection_mandate_id=target_mandate.id and attempt.id<>new.id
        and attempt.status in ('created','submitted','processing','requires_action','succeeded')
        and attempt.created_at>=date_trunc('month',now()) and attempt.created_at<date_trunc('month',now())+interval '1 month';
    if target_mandate.monthly_cap_cents is not null and already_reserved+new.amount_cents>target_mandate.monthly_cap_cents
      then raise exception 'Automatic payment monthly cap would be exceeded'; end if;
  end if;

  if new.payment_method_id is not null then
    select * into target_method from public.billing_payment_methods where id=new.payment_method_id;
    if target_method.status<>'active' then raise exception 'Payment method is not active'; end if;
    if not exists(select 1 from public.payment_method_consents consent where consent.payment_method_id=new.payment_method_id
      and consent.usage_scope='off_session' and consent.revoked_at is null)
      then raise exception 'Off-session payment method consent is required'; end if;
  end if;
  return new;
end;
$$;

create or replace function public.guard_billing_period_transition()
returns trigger language plpgsql set search_path=''
as $$
declare line_count integer; mandate_transition boolean:=coalesce(current_setting('app.mandate_collection',true),'')='on';
begin
  if old.status<>new.status then
    if (select auth.uid()) is not null and current_user not in ('postgres','service_role')
      and new.status in ('approved','collecting','paid','payment_failed')
      then raise exception 'This billing status is controlled by the approval or payment workflow'; end if;
    if not (
      (old.status='draft' and new.status in ('review','void'))
      or (old.status='review' and new.status in ('draft','locked','void'))
      or (old.status='locked' and new.status in ('review','approval_pending','void'))
      or (old.status='locked' and new.status='approved' and mandate_transition)
      or (old.status='approval_pending' and new.status in ('approved','void'))
      or (old.status='approved' and new.status in ('collecting','void'))
      or (old.status='collecting' and new.status in ('paid','payment_failed'))
      or (old.status='payment_failed' and new.status in ('collecting','void'))
    ) then raise exception 'Invalid billing period transition: % -> %',old.status,new.status; end if;
    if new.status='locked' then
      select count(*) into line_count from public.billing_line_items where billing_period_id=new.id;
      if line_count=0 or new.amount_due_cents<=0 then raise exception 'A billing period needs positive line items before locking'; end if;
      new.locked_at:=now();
    elsif new.status='approved' then
      if not mandate_transition and not exists(select 1 from public.billing_approval_requests approval
        where approval.billing_period_id=new.id and approval.approval_status='approved' and approval.amount_cents=new.amount_due_cents)
        then raise exception 'An approved matching request is required'; end if;
      new.approved_at:=now();
    elsif new.status='paid' then new.paid_at:=now();
    elsif new.status='void' then new.voided_at:=now(); end if;
  end if;
  return new;
end;
$$;

create function public.list_automatic_statement_notice_candidates(p_limit integer default 25)
returns table(school_id uuid,billing_account_id uuid,billing_period_id uuid,school_name text,
  reply_to_email text,period_label text,amount_cents bigint,currency text,notice_days smallint)
language sql security definer set search_path=''
as $$
  select period.school_id,period.billing_account_id,period.id,school.name,school.reply_to_email,
    period.label,period.amount_due_cents,period.currency,mandate.advance_notice_days
  from public.billing_periods period
  join public.schools school on school.id=period.school_id
  join public.billing_collection_mandates mandate on mandate.school_id=period.school_id
    and mandate.billing_account_id=period.billing_account_id and mandate.status='active'
  where auth.role()='service_role' and period.status='locked' and period.amount_due_cents>0
    and period.collection_method is distinct from 'outside_only'
    and not exists(select 1 from public.billing_approval_requests approval where approval.billing_period_id=period.id
      and approval.approval_status='approved' and approval.amount_cents=period.amount_due_cents)
    and exists(select 1 from public.billing_payment_methods method join public.payment_method_consents consent
      on consent.payment_method_id=method.id and consent.usage_scope='off_session' and consent.revoked_at is null
      where method.id=mandate.payment_method_id and method.status='active')
    and not exists(select 1 from public.billing_line_items item where item.billing_period_id=period.id and item.amount_cents>0
      and not(item.charge_category_code=any(mandate.permitted_charge_categories)))
    and (mandate.monthly_cap_cents is null or period.amount_due_cents<=mandate.monthly_cap_cents)
    and not exists(select 1 from public.billing_statement_notice_deliveries notice
      where notice.billing_period_id=period.id and notice.mandate_id=mandate.id
        and notice.status<>'failed')
    and (not exists(select 1 from public.billing_statement_notice_deliveries notice
      where notice.billing_period_id=period.id and notice.mandate_id=mandate.id)
      or ((select count(*) from public.billing_statement_notice_deliveries notice
        where notice.billing_period_id=period.id and notice.mandate_id=mandate.id and notice.status='failed')<3
        and (select max(notice.created_at) from public.billing_statement_notice_deliveries notice
          where notice.billing_period_id=period.id and notice.mandate_id=mandate.id)<=now()-interval '6 hours'))
  order by period.locked_at,period.created_at limit greatest(1,least(p_limit,100));
$$;

create function public.prepare_automatic_billing_statement_notice(p_school_id uuid,p_billing_period_id uuid,
  p_from_address text,p_subject text,p_body_sha256 text)
returns table(notice_delivery_id uuid,idempotency_key text,recipient_email text)
language plpgsql security definer set search_path=''
as $$
declare period_row public.billing_periods%rowtype; mandate_row public.billing_collection_mandates%rowtype;
  normalized_email text; delivery_id uuid; delivery_key text; next_attempt integer; fingerprint text;
begin
  if auth.role()<>'service_role' then raise exception 'service_role_required'; end if;
  if p_body_sha256!~'^[0-9a-f]{64}$' or length(trim(p_subject)) not between 1 and 300
    or length(trim(p_from_address)) not between 3 and 320 then raise exception 'invalid_notice_message'; end if;
  perform pg_advisory_xact_lock(hashtextextended('billing-statement-notice:'||p_billing_period_id::text,0));
  select * into period_row from public.billing_periods where school_id=p_school_id and id=p_billing_period_id for update;
  if not found or period_row.status<>'locked' or period_row.collection_method='outside_only' then raise exception 'statement_notice_not_eligible'; end if;
  select * into mandate_row from public.billing_collection_mandates mandate where mandate.school_id=p_school_id
    and mandate.billing_account_id=period_row.billing_account_id and mandate.status='active' for update;
  if not found then raise exception 'active_mandate_required'; end if;
  if mandate_row.monthly_cap_cents is not null and period_row.amount_due_cents>mandate_row.monthly_cap_cents
    then raise exception 'mandate_cap_exceeded'; end if;
  if exists(select 1 from public.billing_line_items item where item.billing_period_id=period_row.id and item.amount_cents>0
    and not(item.charge_category_code=any(mandate_row.permitted_charge_categories))) then raise exception 'mandate_scope_exceeded'; end if;
  select lower(trim(person.email)) into normalized_email from public.billing_accounts account
    join public.people person on person.school_id=account.school_id and person.id=account.billing_contact_person_id and person.status='active'
    where account.school_id=p_school_id and account.id=period_row.billing_account_id and account.status='active';
  if normalized_email is null or normalized_email!~'^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then raise exception 'valid_payer_email_required'; end if;
  if exists(select 1 from public.email_suppressions suppression where suppression.recipient_email=normalized_email) then raise exception 'recipient_suppressed'; end if;
  fingerprint:=public.billing_statement_fingerprint(period_row.id);
  select coalesce(max(notice.attempt_number),0)+1 into next_attempt from public.billing_statement_notice_deliveries notice
    where notice.billing_period_id=period_row.id and notice.mandate_id=mandate_row.id;
  if exists(select 1 from public.billing_statement_notice_deliveries notice where notice.billing_period_id=period_row.id
    and notice.mandate_id=mandate_row.id and notice.statement_sha256=fingerprint
    and notice.status not in ('failed','bounced','suppressed','cancelled')) then raise exception 'statement_notice_already_prepared'; end if;
  delivery_key:='billing-statement-notice/'||period_row.id::text||'/'||mandate_row.id::text||'/attempt/'||next_attempt::text;
  insert into public.billing_statement_notice_deliveries(school_id,billing_account_id,billing_period_id,mandate_id,
    recipient_email,from_address,subject,body_sha256,idempotency_key,amount_cents,currency,charge_categories,
    notice_days,created_by,attempt_number,statement_sha256)
  select p_school_id,period_row.billing_account_id,period_row.id,mandate_row.id,normalized_email,trim(p_from_address),
    trim(p_subject),p_body_sha256,delivery_key,period_row.amount_due_cents,period_row.currency,
    array_agg(distinct item.charge_category_code order by item.charge_category_code),mandate_row.advance_notice_days,
    null,next_attempt,fingerprint from public.billing_line_items item where item.billing_period_id=period_row.id
  returning id into delivery_id;
  insert into public.audit_log(school_id,actor_profile_id,action,entity_type,entity_id,metadata)
    values(p_school_id,null,'billing_statement_notice.automatically_prepared','billing_period',period_row.id,
      jsonb_build_object('notice_delivery_id',delivery_id,'mandate_id',mandate_row.id,'amount_cents',period_row.amount_due_cents,'notice_days',mandate_row.advance_notice_days));
  return query select delivery_id,delivery_key,normalized_email;
end;
$$;

create function public.claim_due_automatic_invoice_collections(p_livemode boolean,p_limit integer default 25)
returns table(payment_attempt_id uuid,school_id uuid,billing_account_id uuid,billing_period_id uuid,
  amount_cents bigint,currency text,stripe_account text,stripe_customer text,stripe_payment_method text,idempotency_key uuid)
language plpgsql security definer set search_path=''
as $$
declare candidate record; attempt_id uuid; key uuid; already_reserved bigint;
begin
  if auth.role()<>'service_role' then raise exception 'service_role_required'; end if;
  for candidate in
    select period.*,mandate.id mandate_id,mandate.payment_method_id,mandate.monthly_cap_cents,
      connection.id connection_id,connection.provider_account_id,customer.id customer_id,customer.provider_customer_id,
      method.provider_payment_method_id
    from public.billing_periods period
    join public.billing_collection_mandates mandate on mandate.school_id=period.school_id
      and mandate.billing_account_id=period.billing_account_id and mandate.status='active'
    join public.school_payment_connections connection on connection.school_id=period.school_id and connection.provider='stripe'
      and connection.livemode=p_livemode and connection.status='enabled' and connection.charges_enabled
    join public.billing_provider_customers customer on customer.school_id=period.school_id
      and customer.billing_account_id=period.billing_account_id and customer.payment_connection_id=connection.id and customer.status='active'
    join public.billing_payment_methods method on method.id=mandate.payment_method_id and method.school_id=period.school_id
      and method.billing_account_id=period.billing_account_id and method.provider_customer_id=customer.id and method.status='active'
    join public.billing_statement_notice_deliveries notice on notice.billing_period_id=period.id and notice.mandate_id=mandate.id
      and notice.status='delivered' and notice.delivered_at is not null
      and notice.amount_cents=period.amount_due_cents and notice.currency=period.currency
      and notice.statement_sha256=public.billing_statement_fingerprint(period.id)
      and notice.delivered_at+make_interval(days=>notice.notice_days)<=now()
    where period.status='locked' and period.collection_method is distinct from 'outside_only'
      and exists(select 1 from public.payment_method_consents consent where consent.payment_method_id=method.id
        and consent.usage_scope='off_session' and consent.revoked_at is null)
      and not exists(select 1 from public.billing_line_items item where item.billing_period_id=period.id and item.amount_cents>0
        and not(item.charge_category_code=any(mandate.permitted_charge_categories)))
      and not exists(select 1 from public.payment_attempts attempt where attempt.billing_period_id=period.id
        and attempt.status in ('created','submitted','processing','requires_action','succeeded'))
    order by notice.delivered_at,period.created_at for update of period skip locked limit greatest(1,least(p_limit,100))
  loop
    select coalesce(sum(attempt.amount_cents),0) into already_reserved from public.payment_attempts attempt
      where attempt.collection_mandate_id=candidate.mandate_id
        and attempt.status in ('created','submitted','processing','requires_action','succeeded')
        and attempt.created_at>=date_trunc('month',now()) and attempt.created_at<date_trunc('month',now())+interval '1 month';
    if candidate.monthly_cap_cents is not null and already_reserved+candidate.amount_due_cents>candidate.monthly_cap_cents then continue; end if;
    perform set_config('app.mandate_collection','on',true);
    update public.billing_periods set status='approved' where id=candidate.id and status='locked';
    if not found then continue; end if;
    key:=gen_random_uuid();
    insert into public.payment_attempts(school_id,billing_account_id,billing_period_id,payment_connection_id,
      provider_customer_id,payment_method_id,collection_mandate_id,amount_cents,currency,idempotency_key,created_by)
    values(candidate.school_id,candidate.billing_account_id,candidate.id,candidate.connection_id,candidate.customer_id,
      candidate.payment_method_id,candidate.mandate_id,candidate.amount_due_cents,candidate.currency,key,null)
    returning id into attempt_id;
    insert into public.audit_log(school_id,actor_profile_id,action,entity_type,entity_id,metadata)
      values(candidate.school_id,null,'invoice_payment.automatically_prepared','payment_attempt',attempt_id,
        jsonb_build_object('billing_account_id',candidate.billing_account_id,'billing_period_id',candidate.id,
          'mandate_id',candidate.mandate_id,'amount_cents',candidate.amount_due_cents,'currency',candidate.currency));
    return query select attempt_id,candidate.school_id,candidate.billing_account_id,candidate.id,
      candidate.amount_due_cents,candidate.currency,candidate.provider_account_id,candidate.provider_customer_id,
      candidate.provider_payment_method_id,key;
  end loop;
end;
$$;

revoke all on function public.list_automatic_statement_notice_candidates(integer),
  public.prepare_automatic_billing_statement_notice(uuid,uuid,text,text,text),
  public.claim_due_automatic_invoice_collections(boolean,integer) from public,anon,authenticated;
grant execute on function public.list_automatic_statement_notice_candidates(integer),
  public.prepare_automatic_billing_statement_notice(uuid,uuid,text,text,text),
  public.claim_due_automatic_invoice_collections(boolean,integer) to service_role;

comment on function public.claim_due_automatic_invoice_collections(boolean,integer) is
  'Atomically revalidates standing authority, delivered notice, scope, monthly cap, saved method, and Stripe connection before reserving automatic invoice charges.';
