alter table public.lesson_events
  add column family_notes text
  check (family_notes is null or length(trim(family_notes)) between 1 and 2000);

create function public.record_lesson_outcome_with_notes(
  p_school_id uuid,
  p_lesson_event_id uuid,
  p_outcome text,
  p_staff_notes text default null,
  p_family_notes text default null
)
returns void
language plpgsql
security definer
set search_path=''
as $$
declare
  actor_id uuid:=auth.uid();
  normalized_family_notes text:=nullif(trim(p_family_notes),'');
begin
  if length(coalesce(normalized_family_notes,''))>2000 then raise exception 'family_notes_too_long';end if;
  perform public.record_lesson_outcome(p_school_id,p_lesson_event_id,p_outcome,p_staff_notes);
  update public.lesson_events set family_notes=normalized_family_notes
  where school_id=p_school_id and id=p_lesson_event_id;
  if normalized_family_notes is not null then
    insert into public.audit_log(school_id,actor_profile_id,action,entity_type,entity_id,metadata)
    values(p_school_id,actor_id,'lesson.family_note_shared','lesson_event',p_lesson_event_id,
      jsonb_build_object('character_count',length(normalized_family_notes)));
  end if;
end;
$$;

create function public.get_client_portal_lesson_notes()
returns table(lesson_id uuid,family_notes text)
language sql stable security definer set search_path=''
as $$
  with identity as (
    select lower(nullif(trim(auth.jwt()->>'email'),'')) email
    where auth.role()='authenticated' and public.current_client_portal_access_state()='ready'
  ),authorized_students as (
    select distinct account.school_id,link.student_id
    from identity
    join public.payer_portal_authorizations portal_auth on portal_auth.normalized_email=identity.email
    join public.billing_accounts account on account.school_id=portal_auth.school_id and account.id=portal_auth.billing_account_id and account.status='active'
    join public.billing_account_students link on link.school_id=account.school_id and link.billing_account_id=account.id
  )
  select event.id,event.family_notes
  from authorized_students access
  join public.lesson_events event on event.school_id=access.school_id and event.student_id=access.student_id
  where event.family_notes is not null and event.starts_at>=now()-interval '3 months' and event.starts_at<now()+interval '3 months'
  order by event.starts_at,event.id;
$$;

revoke all on function public.record_lesson_outcome_with_notes(uuid,uuid,text,text,text),public.get_client_portal_lesson_notes() from public,anon;
grant execute on function public.record_lesson_outcome_with_notes(uuid,uuid,text,text,text) to authenticated;
grant execute on function public.get_client_portal_lesson_notes() to authenticated;

comment on column public.lesson_events.family_notes is 'Lesson-specific note intentionally shared with the family portal. Never store private staff context here.';
comment on function public.get_client_portal_lesson_notes() is 'Returns only explicitly family-shared lesson notes through the current portal identity boundary.';

do $$ begin
  if has_function_privilege('anon','public.get_client_portal_lesson_notes()','EXECUTE')
    or position('payer_portal_authorizations' in pg_get_functiondef('public.get_client_portal_lesson_notes()'::regprocedure))=0
  then raise exception 'family lesson note portal boundary is invalid';end if;
end $$;
