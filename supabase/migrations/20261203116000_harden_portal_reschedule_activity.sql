create or replace function public.get_client_portal_reschedule_slots(p_lesson_event_id uuid)
returns table(teacher_id uuid,teacher_name text,starts_at timestamptz,ends_at timestamptz)
language sql stable security definer set search_path='' as $$
  with authorized_lesson as (
    select event.*,school.timezone,(event.ends_at-event.starts_at) duration
    from public.lesson_events event join public.schools school on school.id=event.school_id
    join public.billing_account_students mapping on mapping.school_id=event.school_id and mapping.student_id=event.student_id
    join public.payer_portal_authorizations portal_auth on portal_auth.school_id=mapping.school_id and portal_auth.billing_account_id=mapping.billing_account_id
    where auth.role()='authenticated' and public.current_client_portal_access_state()='ready'
      and portal_auth.normalized_email=lower(nullif(trim(auth.jwt()->>'email'),''))
      and event.id=p_lesson_event_id and event.status='scheduled' and event.starts_at>now() and event.reschedule_allowed limit 1
  ), candidate as (
    select lesson.id lesson_id,lesson.school_id,lesson.student_id,lesson.teacher_id original_teacher_id,lesson.starts_at original_starts_at,
      teacher.person_id teacher_id,concat_ws(' ',coalesce(nullif(trim(person.preferred_name),''),person.first_name),person.last_name) teacher_name,
      local_slot at time zone lesson.timezone starts_at,(local_slot+lesson.duration) at time zone lesson.timezone ends_at
    from authorized_lesson lesson join public.teacher_availability_rules rule on rule.school_id=lesson.school_id
    join public.teachers teacher on teacher.school_id=rule.school_id and teacher.person_id=rule.teacher_id
    join public.people person on person.school_id=teacher.school_id and person.id=teacher.person_id and person.status='active'
    cross join lateral generate_series(current_date,current_date+60,interval '1 day') calendar(day)
    cross join lateral generate_series(calendar.day+rule.start_time,calendar.day+rule.end_time-lesson.duration,interval '15 minutes') slots(local_slot)
    where rule.weekday=extract(dow from calendar.day)::integer and rule.effective_from<=calendar.day
      and (rule.effective_until is null or rule.effective_until>=calendar.day)
      and (lesson.instrument_id is null or exists(select 1 from public.teacher_instruments mapping where mapping.school_id=lesson.school_id and mapping.teacher_id=teacher.person_id and mapping.instrument_id=lesson.instrument_id))
  )
  select distinct candidate.teacher_id,candidate.teacher_name,candidate.starts_at,candidate.ends_at from candidate
  where candidate.starts_at>now()+interval '1 hour'
    and not(candidate.teacher_id=candidate.original_teacher_id and candidate.starts_at=candidate.original_starts_at)
    and not exists(select 1 from public.lesson_events busy where busy.school_id=candidate.school_id and busy.id<>candidate.lesson_id and busy.teacher_id=candidate.teacher_id and busy.status not in('cancelled','rescheduled') and tstzrange(busy.starts_at,busy.ends_at,'[)')&&tstzrange(candidate.starts_at,candidate.ends_at,'[)'))
    and not exists(select 1 from public.lesson_events busy where busy.school_id=candidate.school_id and busy.id<>candidate.lesson_id and busy.student_id=candidate.student_id and busy.status not in('cancelled','rescheduled') and tstzrange(busy.starts_at,busy.ends_at,'[)')&&tstzrange(candidate.starts_at,candidate.ends_at,'[)'))
  order by candidate.starts_at,candidate.teacher_name limit 80;
$$;

create function public.notify_portal_lesson_reschedule()
returns trigger language plpgsql security definer set search_path='' as $$
declare recipient uuid;
begin
  if new.event_type<>'lesson.rescheduled' or new.source<>'client_portal' then return new;end if;
  for recipient in
    select member.profile_id from public.school_members member where member.school_id=new.school_id and member.status='active' and member.role in('owner','admin')
    union
    select person.profile_id from public.people person where person.school_id=new.school_id and person.id in((new.payload#>>'{previous,teacher_id}')::uuid,(new.payload#>>'{current,teacher_id}')::uuid) and person.profile_id is not null
  loop
    insert into public.owner_notifications(school_id,recipient_profile_id,kind,title,message,href,dedupe_key,entity_type,entity_id,metadata)
    values(new.school_id,recipient,'lesson_created','A family rescheduled a lesson','The family selected an open teacher time in the payer portal. The calendar and lesson history have been updated.','/schools/'||new.school_id,'payer-rescheduled:'||new.id,'lesson_event',new.entity_id,new.payload)
    on conflict(recipient_profile_id,dedupe_key) do nothing;
  end loop;
  return new;
end $$;
create trigger domain_event_notify_portal_reschedule after insert on public.domain_events
for each row when(new.event_type='lesson.rescheduled' and new.source='client_portal') execute function public.notify_portal_lesson_reschedule();
revoke all on function public.notify_portal_lesson_reschedule() from public,anon,authenticated;
