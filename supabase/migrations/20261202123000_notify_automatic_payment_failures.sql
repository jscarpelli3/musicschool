create function public.notify_automatic_payment_failure()
returns trigger language plpgsql security definer set search_path=''
as $$
declare recipient record; account_name text; period_label text;
begin
  if new.collection_mandate_id is null or new.status not in('failed','requires_action')
    or new.status is not distinct from old.status then return new; end if;
  select account.name,period.label into account_name,period_label
    from public.billing_accounts account join public.billing_periods period
      on period.school_id=account.school_id and period.billing_account_id=account.id
    where account.school_id=new.school_id and period.id=new.billing_period_id;
  for recipient in select member.profile_id from public.school_members member
    where member.school_id=new.school_id and member.status='active' and member.role in('owner','admin')
  loop
    insert into public.owner_notifications(school_id,recipient_profile_id,kind,title,message,href,dedupe_key,
      entity_type,entity_id,metadata)
    values(new.school_id,recipient.profile_id,'payment_failed',coalesce(account_name,'A family')||' automatic payment needs attention',
      'The automatic payment for '||coalesce(period_label,'an invoice')||' did not complete. No successful payment was recorded.',
      '/schools/'||new.school_id||'/families/'||new.billing_account_id||'?period='||new.billing_period_id,
      'automatic-payment-failed:'||new.id,'payment_attempt',new.id,
      jsonb_build_object('billing_account_id',new.billing_account_id,'billing_period_id',new.billing_period_id,
        'status',new.status,'failure_code',new.failure_code))
    on conflict(recipient_profile_id,dedupe_key) do nothing;
  end loop;
  return new;
end;
$$;
create trigger payment_attempts_notify_automatic_failure
after update of status on public.payment_attempts for each row
execute function public.notify_automatic_payment_failure();
revoke all on function public.notify_automatic_payment_failure() from public,anon,authenticated;
