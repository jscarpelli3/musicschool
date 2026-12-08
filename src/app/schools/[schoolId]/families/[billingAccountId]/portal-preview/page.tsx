import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LessonCalendar } from "@/components/calendar/lesson-calendar";
import { billingPeriodDescriptor } from "@/lib/domain/state-descriptors";
import { personDisplayName } from "@/lib/people/display-name";
import { lessonPlaceLabel } from "@/lib/scheduling/lesson-place-label";
import { loadMySchoolCapabilities } from "@/lib/auth/school-capabilities";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { AutomaticPaymentSettings } from "@/app/portal/automatic-payment-settings";
import { SchoolPortalHero } from "@/components/portal/school-portal-hero";
import { PencilRule } from "@/components/ui/sketch-accents";

export const dynamic = "force-dynamic";

export default async function FamilyPortalPreviewPage({ params }: { params: Promise<{ schoolId: string; billingAccountId: string }> }) {
  const { schoolId, billingAccountId } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect(`/login?next=/schools/${schoolId}/families/${billingAccountId}/portal-preview`);
  const capabilities = await loadMySchoolCapabilities(schoolId);
  if (!capabilities.has("school.billing.manage")) notFound();

  const admin = createAdminClient();
  const [{ data: school }, { data: account }, { data: links }, { data: people }] = await Promise.all([
    admin.from("schools").select("id,name,timezone,phone,reply_to_email,currency,logo_path,theme_key,font_key").eq("id", schoolId).maybeSingle(),
    admin.from("billing_accounts").select("id,name,status,billing_contact_person_id").eq("school_id", schoolId).eq("id", billingAccountId).maybeSingle(),
    admin.from("billing_account_students").select("student_id").eq("school_id", schoolId).eq("billing_account_id", billingAccountId),
    admin.from("people").select("id,first_name,last_name,preferred_name,email,phone").eq("school_id", schoolId),
  ]);
  if (!school || !account) notFound();
  const { data: schoolLogo } = school.logo_path
    ? await admin.storage.from("school-logos").createSignedUrl(school.logo_path, 3600)
    : { data: null };
  const studentIds = (links ?? []).map((link) => link.student_id);
  const peopleById = new Map((people ?? []).map((person) => [person.id, person]));
  const familyContact = peopleById.get(account.billing_contact_person_id);
  const familyBaseName = account.name.replace(/\s*family$/i, "").trim();
  const familyHeading = familyBaseName ? `${familyBaseName} Family` : "Family";
  const rangeStart = new Date();
  const rangeEnd = new Date(rangeStart);
  rangeEnd.setUTCMonth(rangeEnd.getUTCMonth() + 3);

  const [{ data: lessons }, { data: products }, { data: instruments }, { data: places }, { data: periods }, { data: mandate }] = await Promise.all([
    studentIds.length ? admin.from("lesson_events").select("id,student_id,teacher_id,product_id,instrument_id,place_id,starts_at,ends_at,reschedule_allowed,status,family_notes").eq("school_id", schoolId).in("student_id", studentIds).eq("status", "scheduled").gte("starts_at", rangeStart.toISOString()).lt("starts_at", rangeEnd.toISOString()).order("starts_at") : Promise.resolve({ data: [], error: null }),
    admin.from("service_products").select("id,name").eq("school_id", schoolId),
    admin.from("school_instruments").select("id,name").eq("school_id", schoolId),
    admin.from("lesson_places").select("id,name,kind,details,status").eq("school_id", schoolId),
    admin.from("billing_periods").select("id,label,period_start,period_end,amount_due_cents,currency,status").eq("school_id", schoolId).eq("billing_account_id", billingAccountId).in("status", ["approval_pending", "approved", "collecting", "paid", "payment_failed"]).order("period_start", { ascending: false }),
    admin.from("billing_collection_mandates").select("id,status,monthly_cap_cents,advance_notice_days,accepted_at,payment_method_id").eq("school_id", schoolId).eq("billing_account_id", billingAccountId).eq("status", "active").maybeSingle(),
  ]);
  const periodIds = (periods ?? []).map((period) => period.id);
  const [{ data: lineItems }, { data: approvals }, { data: paymentMethod }] = await Promise.all([
    periodIds.length ? admin.from("billing_line_items").select("billing_period_id,description,amount_cents,service_date,created_at,id").eq("school_id", schoolId).in("billing_period_id", periodIds).order("service_date", { ascending: true, nullsFirst: false }) : Promise.resolve({ data: [], error: null }),
    periodIds.length ? admin.from("billing_approval_requests").select("billing_period_id,approval_status,payment_status,request_version,created_at").eq("school_id", schoolId).eq("billing_account_id", billingAccountId).in("billing_period_id", periodIds).order("request_version", { ascending: false }).order("created_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    mandate?.payment_method_id ? admin.from("billing_payment_methods").select("display_label,last_four").eq("id", mandate.payment_method_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ]);
  const productNames = new Map((products ?? []).map((item) => [item.id, item.name]));
  const instrumentNames = new Map((instruments ?? []).map((item) => [item.id, item.name]));
  const placeNames = new Map((places ?? []).map((item) => [item.id, lessonPlaceLabel(item)]));
  const lessonIds = (lessons ?? []).map((lesson) => lesson.id);
  const { data: pendingRequests } = lessonIds.length ? await admin.from("lesson_change_requests").select("id,lesson_event_id,request_type,status,requested_at").eq("school_id", schoolId).in("lesson_event_id", lessonIds).in("status", ["pending", "in_progress"]).order("requested_at") : { data: [] };
  const pendingRequestByLesson = new Map((pendingRequests ?? []).map((request) => [request.lesson_event_id, request]));
  const money = (cents: number | null, currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format((cents ?? 0) / 100);
  const previewSlotsByLesson = Object.fromEntries(await Promise.all((lessons ?? []).filter((lesson) => lesson.reschedule_allowed).map(async (lesson) => {
    const { data, error } = await supabase.rpc("get_owner_portal_reschedule_slots", { p_school_id: schoolId, p_lesson_event_id: lesson.id });
    if (error) throw new Error(`Family portal availability preview could not load: ${error.message}`);
    return [lesson.id, data ?? []] as const;
  })));

  return <div data-school-theme={school.theme_key} data-school-font={school.font_key} className="family-portal-shell min-h-screen bg-canvas text-ink"><main className="mx-auto min-h-screen max-w-5xl px-5 py-10 sm:px-8 sm:py-16">
    <aside className="mb-8 flex flex-col gap-3 rounded-card border border-brand/35 bg-brand/10 p-5 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-medium uppercase tracking-[0.14em] text-brand">Owner preview</p><p className="mt-1 text-sm text-muted">This is what {account.name} sees. Actions are disabled in preview mode.</p></div><Link href={`/schools/${schoolId}/families/${billingAccountId}`} className="rounded-control border border-line bg-surface px-4 py-2 text-sm">Return to family record</Link></aside>
    <SchoolPortalHero schoolName={school.name} logoUrl={schoolLogo?.signedUrl ?? null} />
    <header className="mt-9"><p className="text-sm text-brand">Family account</p><h2 className="mt-2 font-display text-4xl sm:text-5xl">{familyHeading}</h2><PencilRule className="mt-5 h-3 w-full text-line" /></header>
    <div className="mt-8 py-5 sm:py-6"><p className="text-xs text-muted">Information on file with {school.name}</p><div className="mt-3 grid gap-5 sm:grid-cols-2"><div><p className="text-xs uppercase tracking-[0.12em] text-muted">Family contact</p><p className="mt-2 text-sm font-medium">{familyContact ? personDisplayName(familyContact) : "Not recorded"}</p>{familyContact?.email ? <p className="mt-1 text-sm text-muted">{familyContact.email}</p> : null}{familyContact?.phone ? <p className="mt-1 text-sm text-muted">{familyContact.phone}</p> : null}</div><div><p className="text-xs uppercase tracking-[0.12em] text-muted">Students</p><ul className="mt-2 grid gap-3">{studentIds.map((studentId) => <li key={studentId} className="text-sm font-medium">{peopleById.get(studentId) ? personDisplayName(peopleById.get(studentId)!) : "Student"}</li>)}</ul></div></div></div>
    <section className="mt-section"><h2 className="font-display text-3xl">Statements</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Verify amounts and payment status here whenever an email seems unusual. Approval means you accepted the amount; it does not mean payment is complete.</p><PencilRule className="mt-4 h-3 w-full text-line" />
      <div className="ui-card mt-6 overflow-hidden">{periods?.length ? periods.map((period, periodIndex) => { const descriptor = billingPeriodDescriptor(period.status); const approval = (approvals ?? []).find((item) => item.billing_period_id === period.id); return <div key={period.id}><details><summary className="grid cursor-pointer list-none gap-2 px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_9rem_7rem] sm:items-center sm:px-5"><span className="min-w-0"><strong className="block truncate text-sm font-medium">{period.label}</strong><span className="mt-0.5 block truncate text-xs text-muted">{school.name}</span></span><span className="text-xs font-medium text-brand sm:text-center">{descriptor.label}</span><strong className="text-sm font-semibold sm:text-right">{money(period.amount_due_cents, period.currency)}</strong></summary><PencilRule className="h-3 w-full text-line" /><div className="bg-surface px-4 py-4 sm:px-5"><ul className="grid gap-2 text-sm">{(lineItems ?? []).filter((item) => item.billing_period_id === period.id).map((item) => <li key={item.id} className="flex justify-between gap-5"><span>{item.description}</span><span className="shrink-0">{money(item.amount_cents, period.currency)}</span></li>)}</ul><div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted"><span>Approval: {approval?.approval_status?.replaceAll("_", " ") ?? "not recorded"}</span><span>Payment: {approval?.payment_status?.replaceAll("_", " ") ?? (period.status === "paid" ? "paid" : "not completed")}</span></div>{period.status === "approval_pending" ? <p className="mt-4 rounded-control border border-brand/30 bg-brand/10 p-4 text-sm text-muted">The family can approve this invoice or request a change here.</p> : null}</div></details>{periodIndex < periods.length - 1 ? <PencilRule className="h-3 w-full text-line" /> : null}</div>; }) : <div className="p-5"><p className="text-sm text-muted">No statements have been sent to this family yet.</p></div>}</div>
    </section>
    {mandate?.accepted_at ? <section className="mt-section"><h2 className="font-display text-3xl">Automatic payment</h2><p className="mt-2 text-sm text-muted">Review or change the permission you have given each school.</p><PencilRule className="mt-4 h-3 w-full text-line" /><div className="mt-6"><AutomaticPaymentSettings readOnly schoolId={schoolId} schoolName={school.name} billingAccountId={billingAccountId} billingAccountName={account.name} currency={school.currency} paymentMethodLabel={paymentMethod?.display_label ?? null} paymentMethodLastFour={paymentMethod?.last_four ?? null} monthlyCapCents={mandate.monthly_cap_cents} advanceNoticeDays={mandate.advance_notice_days ?? 0} acceptedAt={mandate.accepted_at} /></div></section> : null}
    <section className="mt-section"><header className="mb-6"><h2 className="font-display text-3xl">Lesson calendar</h2><p className="mt-2 text-xs text-muted">Times shown in {school.timezone}</p><PencilRule className="mt-4 h-3 w-full text-line" /></header><div className="ui-card p-5 sm:p-7"><LessonCalendar readOnly previewSlotsByLesson={previewSlotsByLesson} id={`family-preview-${billingAccountId}`} lessons={(lessons ?? []).map((lesson) => { const pendingRequest = pendingRequestByLesson.get(lesson.id); return { lessonId: lesson.id, studentId: lesson.student_id, studentName: peopleById.get(lesson.student_id) ? personDisplayName(peopleById.get(lesson.student_id)!) : "Student", teacherName: peopleById.get(lesson.teacher_id) ? personDisplayName(peopleById.get(lesson.teacher_id)!) : "Teacher", productName: productNames.get(lesson.product_id) ?? "Lesson", instrumentName: lesson.instrument_id ? instrumentNames.get(lesson.instrument_id) ?? null : null, placeName: placeNames.get(lesson.place_id) ?? "No place assigned", familyNote: lesson.family_notes, startsAt: lesson.starts_at, endsAt: lesson.ends_at, rescheduleAllowed: lesson.reschedule_allowed, pendingRequest: pendingRequest ? { id: pendingRequest.id, type: pendingRequest.request_type, status: pendingRequest.status, requestedAt: pendingRequest.requested_at } : null }; })} rangeStart={rangeStart} rangeEnd={rangeEnd} timeZone={school.timezone} schoolContact={{ name: school.name, phone: school.phone, email: school.reply_to_email }} /></div></section>
  </main></div>;
}
