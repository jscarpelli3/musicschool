do $$ begin
  if has_function_privilege('anon','public.get_client_portal_reschedule_slots(uuid)','EXECUTE')
    or has_function_privilege('anon','public.reschedule_client_portal_lesson_to_open_slot(uuid,uuid,timestamptz)','EXECUTE')
    or not has_function_privilege('authenticated','public.get_client_portal_reschedule_slots(uuid)','EXECUTE')
    or not has_function_privilege('authenticated','public.reschedule_client_portal_lesson_to_open_slot(uuid,uuid,timestamptz)','EXECUTE')
  then raise exception 'portal open-slot grants are incorrect';end if;
  if position('payer_portal_authorizations' in pg_get_functiondef('public.get_client_portal_reschedule_slots(uuid)'::regprocedure))=0
    or position('teacher_availability_rules' in pg_get_functiondef('public.get_client_portal_reschedule_slots(uuid)'::regprocedure))=0
    or position('tstzrange' in pg_get_functiondef('public.get_client_portal_reschedule_slots(uuid)'::regprocedure))=0
    or position('slot_no_longer_available' in pg_get_functiondef('public.reschedule_client_portal_lesson_to_open_slot(uuid,uuid,timestamptz)'::regprocedure))=0
  then raise exception 'portal open-slot safeguards are incomplete';end if;
  if has_function_privilege('anon','public.update_payer_record(uuid,uuid,text,text,text,text,text)','EXECUTE')
    or not has_function_privilege('authenticated','public.update_payer_record(uuid,uuid,text,text,text,text,text)','EXECUTE')
    or position('has_school_capability' in pg_get_functiondef('public.update_payer_record(uuid,uuid,text,text,text,text,text)'::regprocedure))=0
  then raise exception 'payer record update boundary is incomplete';end if;
end $$;
