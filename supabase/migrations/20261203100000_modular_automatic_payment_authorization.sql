create table public.automatic_payment_authorization_requests(
  id uuid primary key default gen_random_uuid(), school_id uuid not null, billing_account_id uuid not null,
  token_hash text not null unique check(token_hash~'^[0-9a-f]{64}$'),
  status text not null default 'pending' check(status in('pending','completed','cancelled','expired')),
  expires_at timestamptz not null, created_by uuid not null references public.profiles(id) on delete restrict,
  completed_at timestamptz, cancelled_at timestamptz, created_at timestamptz not null default now(),
  unique(school_id,id), foreign key(school_id,billing_account_id) references public.billing_accounts(school_id,id) on delete restrict
);
create index automatic_payment_authorization_account_idx on public.automatic_payment_authorization_requests(school_id,billing_account_id,created_at desc);
alter table public.automatic_payment_authorization_requests enable row level security;
create policy automatic_payment_authorization_owner_select on public.automatic_payment_authorization_requests for select to authenticated
using(public.has_school_capability(school_id,'school.billing.manage'));
grant select on public.automatic_payment_authorization_requests to authenticated;
grant select,insert,update on public.automatic_payment_authorization_requests to service_role;

alter table public.billing_collection_mandates alter column source_approval_request_id drop not null;
alter table public.billing_collection_mandates add column source_authorization_request_id uuid;
alter table public.billing_collection_mandates add constraint billing_collection_mandates_source_authorization_fkey
  foreign key(school_id,source_authorization_request_id) references public.automatic_payment_authorization_requests(school_id,id) on delete restrict;
alter table public.billing_collection_mandates add constraint billing_collection_mandates_one_source_check
  check(num_nonnulls(source_approval_request_id,source_authorization_request_id)=1);

create function public.get_automatic_payment_authorization(raw_token text)
returns table(eligible boolean,reason text,school_name text,billing_account_name text,payment_method_label text,
  payment_method_last_four text,currency text,active_mandate_id uuid,monthly_cap_cents bigint,advance_notice_days smallint,expires_at timestamptz)
language sql stable security definer set search_path='' as $$
with request as(
 select request.*,school.name school_name,school.currency,account.name account_name
 from public.automatic_payment_authorization_requests request join public.schools school on school.id=request.school_id
 join public.billing_accounts account on account.id=request.billing_account_id and account.school_id=request.school_id
 where request.token_hash=encode(extensions.digest(raw_token,'sha256'),'hex') and request.status in('pending','completed') and request.expires_at>now() limit 1
), method as(
 select payment.* from public.billing_payment_methods payment join request on request.school_id=payment.school_id and request.billing_account_id=payment.billing_account_id
 where payment.status='active' and payment.is_default and exists(select 1 from public.payment_method_consents consent where consent.payment_method_id=payment.id and consent.usage_scope='off_session' and consent.revoked_at is null) limit 1
), mandate as(
 select active.* from public.billing_collection_mandates active join request on request.school_id=active.school_id and request.billing_account_id=active.billing_account_id where active.status='active' limit 1
)
select method.id is not null,case when method.id is null then 'active_saved_method_required' else null end,
 request.school_name,request.account_name,method.display_label,method.last_four,request.currency,mandate.id,
 mandate.monthly_cap_cents,mandate.advance_notice_days,request.expires_at
from request left join method on true left join mandate on true;
$$;

create function public.accept_automatic_payment_authorization(raw_token text,p_monthly_cap_cents bigint,p_advance_notice_days smallint,p_evidence jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare request_row record; method public.billing_payment_methods%rowtype; prior_id uuid; mandate_id uuid; terms text;
begin
 if auth.role()<>'service_role' then raise exception 'service_role_required'; end if;
 select request.*,school.name school_name,school.currency,account.name account_name into request_row
 from public.automatic_payment_authorization_requests request join public.schools school on school.id=request.school_id
 join public.billing_accounts account on account.id=request.billing_account_id and account.school_id=request.school_id
 where request.token_hash=encode(extensions.digest(raw_token,'sha256'),'hex') for update of request;
 if not found or request_row.status<>'pending' or request_row.expires_at<=now() then raise exception 'authorization_request_unavailable'; end if;
 if p_advance_notice_days not between 1 and 14 or p_monthly_cap_cents is not null and p_monthly_cap_cents<=0 then raise exception 'invalid_authorization_terms'; end if;
 select payment.* into method from public.billing_payment_methods payment where payment.school_id=request_row.school_id
  and payment.billing_account_id=request_row.billing_account_id and payment.status='active' and payment.is_default
  and exists(select 1 from public.payment_method_consents consent where consent.payment_method_id=payment.id and consent.usage_scope='off_session' and consent.revoked_at is null) for update;
 if not found then raise exception 'active_saved_method_required'; end if;
 terms:='I authorize '||request_row.school_name||' to automatically charge the saved payment method ending in '||coalesce(method.last_four,'the displayed digits')||
  ' for itemized charges on '||request_row.account_name||'. I will receive each itemized invoice at least '||p_advance_notice_days||' day(s) before collection. '||
  case when p_monthly_cap_cents is null then 'I have not set a monthly maximum.' else 'Combined automatic charges may not exceed '||to_char(p_monthly_cap_cents/100.0,'FM999999990.00')||' '||upper(request_row.currency)||' per month.' end||
  ' I can revoke this authorization for future charges.';
 select id into prior_id from public.billing_collection_mandates where billing_account_id=request_row.billing_account_id and status='active' for update;
 if prior_id is not null then update public.billing_collection_mandates set status='superseded',superseded_at=now() where id=prior_id;
  insert into public.billing_collection_mandate_events(school_id,mandate_id,event_type,channel,evidence) values(request_row.school_id,prior_id,'superseded','payer_portal',jsonb_build_object('authorization_request_id',request_row.id)); end if;
 insert into public.billing_collection_mandates(school_id,billing_account_id,payment_method_id,monthly_cap_cents,advance_notice_days,
  terms_version,terms_text,terms_sha256,channel,source_authorization_request_id,evidence,accepted_at)
 values(request_row.school_id,request_row.billing_account_id,method.id,p_monthly_cap_cents,p_advance_notice_days,
  'automatic-itemized-v2',terms,encode(extensions.digest(terms,'sha256'),'hex'),'payer_portal',request_row.id,coalesce(p_evidence,'{}'::jsonb),now()) returning id into mandate_id;
 insert into public.billing_collection_mandate_events(school_id,mandate_id,event_type,channel,evidence) values(request_row.school_id,mandate_id,'accepted','payer_portal',jsonb_build_object('terms_version','automatic-itemized-v2','monthly_cap_cents',p_monthly_cap_cents,'advance_notice_days',p_advance_notice_days));
 update public.automatic_payment_authorization_requests set status='completed',completed_at=now() where id=request_row.id;
 return mandate_id;
end; $$;

revoke all on function public.get_automatic_payment_authorization(text),public.accept_automatic_payment_authorization(text,bigint,smallint,jsonb) from public,anon,authenticated;
grant execute on function public.get_automatic_payment_authorization(text),public.accept_automatic_payment_authorization(text,bigint,smallint,jsonb) to service_role;
