create function public.submit_client_lesson_change_request_with_note(
  p_lesson_event_id uuid,p_request_type text,p_requested_resolution text,p_request_note text default null
) returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare preview jsonb;scenario_value text;clean_note text:=nullif(trim(coalesce(p_request_note,'')),'');result jsonb;request_id uuid;
begin
  if clean_note is not null and length(clean_note)>1000 then raise exception 'invalid_requester_details';end if;
  if(p_request_type='cancellation' and p_requested_resolution not in('cancel','reschedule','lesson_credit'))
    or(p_request_type='reschedule' and p_requested_resolution<>'reschedule') then raise exception 'invalid_resolution';end if;
  preview:=public.preview_client_lesson_change_request(p_lesson_event_id,p_request_type);
  if preview->>'policy_version_id' is null then
    result:=public.submit_client_lesson_change_without_policy(p_lesson_event_id,p_request_type,p_requested_resolution);
    request_id:=(result->>'request_id')::uuid;
    if clean_note is not null and result->>'result'='submitted' then
      update public.lesson_change_requests set request_note=clean_note where id=request_id and requester_auth_user_id=auth.uid();
      update public.owner_notifications set message=message||' Family note: '||clean_note,
        metadata=metadata||jsonb_build_object('request_note',clean_note) where entity_type='lesson_change_request' and entity_id=request_id;
      update public.lesson_request_email_outbox set message_text=message_text||' Family note: '||clean_note where request_id=request_id;
      update public.domain_events set payload=payload||jsonb_build_object('request_note',clean_note)
        where entity_type='lesson_change_request' and entity_id=request_id and event_type='lesson_change_request.submitted';
      update public.audit_log set metadata=metadata||jsonb_build_object('request_note',clean_note)
        where entity_type='lesson_change_request' and entity_id=request_id and action='lesson_change_request.submitted';
    end if;
    return result||jsonb_build_object('request_note_recorded',clean_note is not null);
  end if;
  scenario_value:=case p_request_type when 'reschedule' then 'student_reschedule' else 'student_cancellation' end;
  return public.submit_lesson_change_request_core((preview->>'school_id')::uuid,p_lesson_event_id,p_request_type,p_requested_resolution,
    'family',scenario_value,auth.uid(),lower(trim(auth.jwt()->>'email')),clean_note,'payer','family_portal');
end $$;
revoke all on function public.submit_client_lesson_change_request_with_note(uuid,text,text,text) from public,anon;
grant execute on function public.submit_client_lesson_change_request_with_note(uuid,text,text,text) to authenticated;

do $$ begin
  if has_function_privilege('anon','public.submit_client_lesson_change_request_with_note(uuid,text,text,text)','EXECUTE')
    or not has_function_privilege('authenticated','public.submit_client_lesson_change_request_with_note(uuid,text,text,text)','EXECUTE')
    or position('p_request_note' in pg_get_functiondef('public.submit_client_lesson_change_request_with_note(uuid,text,text,text)'::regprocedure))=0
  then raise exception 'family request note boundary is incorrect';end if;
end $$;
