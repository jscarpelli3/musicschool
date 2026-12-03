create or replace function public.update_payer_record(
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
  update public.people set first_name=trim(coalesce(p_first_name,'')),last_name=trim(coalesce(p_last_name,'')),email=normalized_email,phone=nullif(trim(p_phone),'')
  where school_id=p_school_id and id=account_row.billing_contact_person_id;
  update public.billing_accounts set name=trim(p_account_name) where school_id=p_school_id and id=p_billing_account_id;
  insert into public.audit_log(school_id,actor_profile_id,action,entity_type,entity_id,metadata)
  values(p_school_id,actor,'school.payer_record_updated','billing_account',p_billing_account_id,jsonb_build_object('billing_contact_person_id',account_row.billing_contact_person_id,'email_changed',lower(coalesce(trim(person_row.email),''))<>normalized_email,'pending_requests_cancelled',cancelled_count));
  return cancelled_count;
end $$;
