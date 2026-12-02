create or replace function public.list_automatic_statement_notice_candidates(p_limit integer default 25)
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
    -- Provider rejections can retry at most twice, six hours apart. Bounces,
    -- complaints, suppressions, reconciliation cases, and cancellations never
    -- retry automatically.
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
