create or replace function public.get_client_portal_reschedule_slots(p_lesson_event_id uuid)
returns table(teacher_id uuid,teacher_name text,starts_at timestamptz,ends_at timestamptz)
language sql stable security definer set search_path='' as $$
  with authorized_lesson as (
    select event.*,school.timezone,(event.ends_at-event.starts_at) duration from public.lesson_events event
    join public.schools school on school.id=event.school_id
    join public.billing_account_students mapping on mapping.school_id=event.school_id and mapping.student_id=event.student_id
    join public.payer_portal_authorizations portal_auth on portal_auth.school_id=mapping.school_id and portal_auth.billing_account_id=mapping.billing_account_id
    where auth.role()='authenticated' and public.current_client_portal_access_state()='ready'
      and portal_auth.normalized_email=lower(nullif(trim(auth.jwt()->>'email'),'')) and event.id=p_lesson_event_id
      and event.status='scheduled' and event.starts_at>now() and event.reschedule_allowed limit 1
  ),candidate as (
    select lesson.id lesson_id,lesson.school_id,lesson.student_id,lesson.teacher_id original_teacher_id,lesson.starts_at original_starts_at,
      teacher.person_id teacher_id,concat_ws(' ',coalesce(nullif(trim(person.preferred_name),''),person.first_name),person.last_name) teacher_name,
      local_slot at time zone lesson.timezone starts_at,(local_slot+lesson.duration) at time zone lesson.timezone ends_at
    from authorized_lesson lesson join public.teacher_availability_rules rule on rule.school_id=lesson.school_id
    join public.teachers teacher on teacher.school_id=rule.school_id and teacher.person_id=rule.teacher_id
    join public.people person on person.school_id=teacher.school_id and person.id=teacher.person_id and person.status='active'
    cross join lateral generate_series(0,60) calendar(day_offset)
    cross join lateral generate_series(
      ((now() at time zone lesson.timezone)::date+calendar.day_offset)+rule.start_time,
      ((now() at time zone lesson.timezone)::date+calendar.day_offset)+rule.end_time-lesson.duration,
      interval '15 minutes'
    ) slots(local_slot)
    where rule.weekday=extract(dow from ((now() at time zone lesson.timezone)::date+calendar.day_offset))::integer
      and rule.effective_from<=((now() at time zone lesson.timezone)::date+calendar.day_offset)
      and(rule.effective_until is null or rule.effective_until>=((now() at time zone lesson.timezone)::date+calendar.day_offset))
      and(teacher.person_id=lesson.teacher_id or lesson.instrument_id is null or exists(select 1 from public.teacher_instruments mapping
        where mapping.school_id=lesson.school_id and mapping.teacher_id=teacher.person_id and mapping.instrument_id=lesson.instrument_id))
  )
  select distinct candidate.teacher_id,candidate.teacher_name,candidate.starts_at,candidate.ends_at from candidate
  where candidate.starts_at>now()+interval '1 hour' and not(candidate.teacher_id=candidate.original_teacher_id and candidate.starts_at=candidate.original_starts_at)
    and not exists(select 1 from public.lesson_events busy where busy.school_id=candidate.school_id and busy.id<>candidate.lesson_id
      and busy.teacher_id=candidate.teacher_id and busy.status not in('cancelled','rescheduled') and tstzrange(busy.starts_at,busy.ends_at,'[)')&&tstzrange(candidate.starts_at,candidate.ends_at,'[)'))
    and not exists(select 1 from public.lesson_events busy where busy.school_id=candidate.school_id and busy.id<>candidate.lesson_id
      and busy.student_id=candidate.student_id and busy.status not in('cancelled','rescheduled') and tstzrange(busy.starts_at,busy.ends_at,'[)')&&tstzrange(candidate.starts_at,candidate.ends_at,'[)'))
  order by candidate.starts_at,candidate.teacher_name limit 80;
$$;

create or replace function public.get_owner_portal_reschedule_slots(p_school_id uuid,p_lesson_event_id uuid)
returns table(teacher_id uuid,teacher_name text,starts_at timestamptz,ends_at timestamptz)
language sql stable security definer set search_path='' as $$
  with authorized_lesson as (
    select event.*,school.timezone,(event.ends_at-event.starts_at) duration from public.lesson_events event
    join public.schools school on school.id=event.school_id
    where auth.uid() is not null and public.has_school_capability(p_school_id,'school.lessons.manage') and event.school_id=p_school_id
      and event.id=p_lesson_event_id and event.status='scheduled' and event.starts_at>now() and event.reschedule_allowed limit 1
  ),candidate as (
    select lesson.id lesson_id,lesson.school_id,lesson.student_id,lesson.teacher_id original_teacher_id,lesson.starts_at original_starts_at,
      teacher.person_id teacher_id,concat_ws(' ',coalesce(nullif(trim(person.preferred_name),''),person.first_name),person.last_name) teacher_name,
      local_slot at time zone lesson.timezone starts_at,(local_slot+lesson.duration) at time zone lesson.timezone ends_at
    from authorized_lesson lesson join public.teacher_availability_rules rule on rule.school_id=lesson.school_id
    join public.teachers teacher on teacher.school_id=rule.school_id and teacher.person_id=rule.teacher_id
    join public.people person on person.school_id=teacher.school_id and person.id=teacher.person_id and person.status='active'
    cross join lateral generate_series(0,60) calendar(day_offset)
    cross join lateral generate_series(
      ((now() at time zone lesson.timezone)::date+calendar.day_offset)+rule.start_time,
      ((now() at time zone lesson.timezone)::date+calendar.day_offset)+rule.end_time-lesson.duration,
      interval '15 minutes'
    ) slots(local_slot)
    where rule.weekday=extract(dow from ((now() at time zone lesson.timezone)::date+calendar.day_offset))::integer
      and rule.effective_from<=((now() at time zone lesson.timezone)::date+calendar.day_offset)
      and(rule.effective_until is null or rule.effective_until>=((now() at time zone lesson.timezone)::date+calendar.day_offset))
      and(teacher.person_id=lesson.teacher_id or lesson.instrument_id is null or exists(select 1 from public.teacher_instruments mapping
        where mapping.school_id=lesson.school_id and mapping.teacher_id=teacher.person_id and mapping.instrument_id=lesson.instrument_id))
  )
  select distinct candidate.teacher_id,candidate.teacher_name,candidate.starts_at,candidate.ends_at from candidate
  where candidate.starts_at>now()+interval '1 hour' and not(candidate.teacher_id=candidate.original_teacher_id and candidate.starts_at=candidate.original_starts_at)
    and not exists(select 1 from public.lesson_events busy where busy.school_id=candidate.school_id and busy.id<>candidate.lesson_id
      and busy.teacher_id=candidate.teacher_id and busy.status not in('cancelled','rescheduled') and tstzrange(busy.starts_at,busy.ends_at,'[)')&&tstzrange(candidate.starts_at,candidate.ends_at,'[)'))
    and not exists(select 1 from public.lesson_events busy where busy.school_id=candidate.school_id and busy.id<>candidate.lesson_id
      and busy.student_id=candidate.student_id and busy.status not in('cancelled','rescheduled') and tstzrange(busy.starts_at,busy.ends_at,'[)')&&tstzrange(candidate.starts_at,candidate.ends_at,'[)'))
  order by candidate.starts_at,candidate.teacher_name limit 80;
$$;

revoke all on function public.get_client_portal_reschedule_slots(uuid),public.get_owner_portal_reschedule_slots(uuid,uuid) from public,anon;
grant execute on function public.get_client_portal_reschedule_slots(uuid),public.get_owner_portal_reschedule_slots(uuid,uuid) to authenticated;
