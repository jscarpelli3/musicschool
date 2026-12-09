create function public.get_client_portal_family_information()
returns table(
  school_id uuid,
  school_name text,
  billing_account_id uuid,
  billing_account_name text,
  payer_name text,
  payer_email text,
  payer_phone text,
  student_id uuid,
  student_name text,
  student_email text,
  student_phone text
)
language sql stable security definer set search_path=''
as $$
  with identity as (
    select lower(nullif(trim(auth.jwt()->>'email'),'')) email
    where auth.role()='authenticated'
      and public.current_client_portal_access_state()='ready'
  ), authorized_accounts as (
    select account.school_id,account.id,account.name,account.billing_contact_person_id
    from identity
    join public.payer_portal_authorizations portal_auth
      on portal_auth.normalized_email=identity.email
    join public.billing_accounts account
      on account.school_id=portal_auth.school_id
      and account.id=portal_auth.billing_account_id
      and account.status='active'
  )
  select account.school_id,school.name,account.id,account.name,
    concat_ws(' ',coalesce(nullif(trim(payer.preferred_name),''),payer.first_name),payer.last_name),
    payer.email,payer.phone,student_person.id,
    concat_ws(' ',coalesce(nullif(trim(student_person.preferred_name),''),student_person.first_name),student_person.last_name),
    student_person.email,student_person.phone
  from authorized_accounts account
  join public.schools school on school.id=account.school_id
  join public.people payer
    on payer.school_id=account.school_id
    and payer.id=account.billing_contact_person_id
    and payer.status='active'
  left join public.billing_account_students link
    on link.school_id=account.school_id
    and link.billing_account_id=account.id
  left join public.students student
    on student.school_id=link.school_id
    and student.person_id=link.student_id
    and student.enrollment_status in ('active','paused')
  left join public.people student_person
    on student_person.school_id=student.school_id
    and student_person.id=student.person_id
    and student_person.status='active'
  order by school.name,account.name,student_person.last_name,student_person.first_name,student_person.id;
$$;

revoke all on function public.get_client_portal_family_information() from public,anon;
grant execute on function public.get_client_portal_family_information() to authenticated;

comment on function public.get_client_portal_family_information() is
  'Returns read-only payer and linked student contact information for the current unambiguous family-portal identity.';

do $$
begin
  if has_function_privilege('anon','public.get_client_portal_family_information()','EXECUTE')
    or not has_function_privilege('authenticated','public.get_client_portal_family_information()','EXECUTE')
    or position('payer_portal_authorizations' in pg_get_functiondef('public.get_client_portal_family_information()'::regprocedure))=0
    or position('current_client_portal_access_state' in pg_get_functiondef('public.get_client_portal_family_information()'::regprocedure))=0
  then raise exception 'client portal family information boundary is invalid';end if;
end $$;
