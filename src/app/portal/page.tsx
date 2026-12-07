import { createClient } from "@/lib/supabase/server";
import { LessonCalendar } from "@/components/calendar/lesson-calendar";
import { PortalAuth } from "./portal-auth";
import { PortalSignOut } from "./portal-sign-out";
import { AutomaticPaymentSettings } from "./automatic-payment-settings";
import { billingPeriodDescriptor } from "@/lib/domain/state-descriptors";
import type { Json } from "@/types/database";
import { InvoiceDecisionControls } from "./invoice-decision-controls";
import { AuthPhotoShell } from "@/components/auth/auth-photo-shell";

export const dynamic = "force-dynamic";

export default async function ClientPortalPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) return <AuthPhotoShell
    imageSrc="/images/unsplash/young-vocalist.webp"
    imageAlt="A young singer practicing at a studio microphone"
    imagePosition="58% center"
    photographer="Jason Rosewell"
    photographerUrl="https://unsplash.com/@jasonrosewell?utm_source=unsplash&utm_medium=referral&utm_content=creditCopyText"
    photoUrl="https://unsplash.com/photos/boy-singing-on-microphone-with-pop-filter-ASKeuOZqhYU?utm_source=unsplash&utm_medium=referral&utm_content=creditCopyText"
    kicker="Common Time for families"
    title="Lessons, statements, and schedule details in one familiar place."
  ><PortalAuth /></AuthPhotoShell>;

  const email = typeof auth.claims.email === "string" ? auth.claims.email : "your verified email";
  const { data: accessState, error: accessError } = await supabase.rpc("current_client_portal_access_state");
  if (accessError) throw new Error(`Portal access could not be checked: ${accessError.message}`);

  if (accessState !== "ready") return <main className="mx-auto min-h-screen max-w-4xl px-5 py-10 sm:px-8 sm:py-16">
    <header className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end"><div><p className="text-sm text-brand">Family scheduling</p><h1 className="mt-3 font-display text-5xl">{accessState === "ambiguous" ? "Account needs attention" : "Portal not set up"}</h1></div><PortalSignOut /></header>
    <section className="ui-card mt-10 p-6 sm:p-8"><p className="text-sm leading-6">{accessState === "ambiguous" ? "More than one family account uses this email. Please contact the school for help." : <>The family portal for <strong>{email}</strong> has not been set up yet.</>}</p><p className="mt-3 text-sm leading-6 text-muted">Check that you used the email address your school has on file, or contact the school for help.</p></section>
  </main>;

  const [{ data: lessons, error }, { data: collectionAccounts, error: collectionError }, { data: statements, error: statementError }, { data: familyInformation, error: familyInformationError }] = await Promise.all([
    supabase.rpc("get_client_portal_lessons"),
    supabase.rpc("get_client_portal_collection_accounts"),
    supabase.rpc("get_client_portal_statements"),
    supabase.rpc("get_client_portal_family_information"),
  ]);
  if (error) throw new Error(`Portal schedule could not load: ${error.message}`);
  if (collectionError) throw new Error(`Portal payment settings could not load: ${collectionError.message}`);
  if (statementError) throw new Error(`Portal statements could not load: ${statementError.message}`);
  if (familyInformationError) throw new Error(`Family information could not load: ${familyInformationError.message}`);
  const rangeStart = new Date();
  const rangeEnd = new Date(rangeStart);
  rangeEnd.setUTCMonth(rangeEnd.getUTCMonth() + 3);
  const schools = new Map<string, { name: string; timeZone: string; phone: string | null; email: string | null; lessons: NonNullable<typeof lessons> }>();
  for (const lesson of lessons ?? []) {
    const school = schools.get(lesson.school_id) ?? { name: lesson.school_name, timeZone: lesson.school_timezone, phone: lesson.school_phone, email: lesson.school_email, lessons: [] };
    school.lessons.push(lesson);
    schools.set(lesson.school_id, school);
  }
  const money = (cents: number, currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
  const statementItems = (value: Json) => Array.isArray(value) ? value.filter((item): item is Record<string, Json | undefined> => Boolean(item) && typeof item === "object" && !Array.isArray(item)) : [];
  const familyAccounts = new Map<string, {
    schoolName: string;
    accountName: string;
    payerName: string;
    payerEmail: string;
    payerPhone: string | null;
    students: Array<{ id: string; name: string; email: string | null; phone: string | null }>;
  }>();
  for (const row of familyInformation ?? []) {
    const key = `${row.school_id}:${row.billing_account_id}`;
    const account = familyAccounts.get(key) ?? {
      schoolName: row.school_name,
      accountName: row.billing_account_name,
      payerName: row.payer_name,
      payerEmail: row.payer_email,
      payerPhone: row.payer_phone,
      students: [],
    };
    if (row.student_id && row.student_name && !account.students.some((student) => student.id === row.student_id)) {
      account.students.push({ id: row.student_id, name: row.student_name, email: row.student_email, phone: row.student_phone });
    }
    familyAccounts.set(key, account);
  }

  return <main className="mx-auto min-h-screen max-w-5xl px-5 py-10 sm:px-8 sm:py-16">
    <header className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end"><div><p className="text-sm text-brand">Family scheduling</p><h1 className="mt-3 font-display text-5xl">Upcoming lessons</h1><p className="mt-3 text-xs text-muted">Signed in as {email}</p><p className="mt-1 text-xs leading-5 text-muted">Need to change this email? Contact your school. They manage the email connected to your family account.</p></div><PortalSignOut /></header>
    <p className="mt-6 max-w-2xl text-sm leading-6 text-muted">Scheduled lessons for the next three months. On phones, the same calendar becomes a compact agenda for easier reading.</p>
    <section className="mt-section">
      <h2 className="font-display text-3xl">Family information</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">This is the contact information your school has on file. Contact the school if anything needs to change.</p>
      <div className="mt-6 grid gap-5">{Array.from(familyAccounts.entries()).map(([key, account]) => <article key={key} className="ui-card p-5 sm:p-6">
        <header><h3 className="font-display text-2xl">{account.accountName}</h3><p className="mt-1 text-xs text-muted">{account.schoolName}</p></header>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div><p className="text-xs uppercase tracking-[0.12em] text-muted">Family contact</p><p className="mt-2 text-sm font-medium">{account.payerName}</p><p className="mt-1 text-sm text-muted">{account.payerEmail}</p>{account.payerPhone ? <p className="mt-1 text-sm text-muted">{account.payerPhone}</p> : null}</div>
          <div><p className="text-xs uppercase tracking-[0.12em] text-muted">Students</p>{account.students.length ? <ul className="mt-2 grid gap-3">{account.students.map((student) => <li key={student.id}><p className="text-sm font-medium">{student.name}</p>{student.email ? <p className="mt-1 text-sm text-muted">{student.email}</p> : null}{student.phone ? <p className="mt-1 text-sm text-muted">{student.phone}</p> : null}</li>)}</ul> : <p className="mt-2 text-sm text-muted">No students are attached to this family account.</p>}</div>
        </div>
      </article>)}</div>
    </section>
    <section className="mt-section">
      <h2 className="font-display text-3xl">Statements</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Verify amounts and payment status here whenever an email seems unusual. Approval means you accepted the amount; it does not mean payment is complete.</p>
      <div className="mt-6 grid gap-4">{statements?.length ? statements.map((statement) => {
        const descriptor = billingPeriodDescriptor(statement.period_status);
        const items = statementItems(statement.line_items);
        return <details key={statement.billing_period_id} className="ui-card p-5 sm:p-6">
          <summary className="grid cursor-pointer list-none gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-center">
            <span><strong className="font-medium">{statement.period_label}</strong><span className="mt-1 block text-sm text-muted">{statement.school_name} · {statement.billing_account_name}</span></span>
            <span className="text-sm text-brand">{descriptor.label}</span>
            <strong className="font-display text-2xl font-normal">{money(statement.amount_due_cents, statement.currency)}</strong>
          </summary>
          <div className="mt-5 rounded-control bg-surface p-4">
            <ul className="grid gap-3 text-sm">{items.map((item, index) => <li key={`${String(item.description)}-${index}`} className="flex justify-between gap-5"><span>{String(item.description ?? "Statement item")}</span><span>{money(Number(item.amount_cents ?? 0), statement.currency)}</span></li>)}</ul>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted"><span>Approval: {statement.approval_status?.replaceAll("_", " ") ?? "not recorded"}</span><span>Payment: {statement.payment_status?.replaceAll("_", " ") ?? (statement.period_status === "paid" ? "paid" : "not completed")}</span></div>
            {statement.period_status === "approval_pending" && statement.approval_status === "pending" ? <InvoiceDecisionControls schoolId={statement.school_id} billingPeriodId={statement.billing_period_id} amount={money(statement.amount_due_cents, statement.currency)} /> : null}
          </div>
        </details>;
      }) : <div className="ui-card p-6"><p className="text-sm text-muted">No statements have been sent to this family yet.</p></div>}</div>
    </section>
    {collectionAccounts?.some((account) => account.mandate_status === "active") ? <section className="mt-section">
      <h2 className="font-display text-3xl">Automatic payment</h2>
      <p className="mt-2 text-sm text-muted">Review or change the permission you have given each school.</p>
      <div className="mt-6 grid gap-5">{collectionAccounts.filter((account) => account.mandate_status === "active" && account.accepted_at).map((account) => <AutomaticPaymentSettings
        key={account.mandate_id}
        schoolId={account.school_id}
        schoolName={account.school_name}
        billingAccountId={account.billing_account_id}
        billingAccountName={account.billing_account_name}
        currency={account.currency!}
        paymentMethodLabel={account.payment_method_label}
        paymentMethodLastFour={account.payment_method_last_four}
        monthlyCapCents={account.monthly_cap_cents}
        advanceNoticeDays={account.advance_notice_days!}
        acceptedAt={account.accepted_at!}
      />)}</div>
    </section> : null}
    <div className="mt-section space-y-section">{lessons?.length ? Array.from(schools.entries()).map(([schoolId, school]) => <section key={schoolId}>
      <header className="mb-6"><h2 className="font-display text-3xl">{schools.size > 1 ? school.name : "Lesson calendar"}</h2><p className="mt-2 text-xs text-muted">Times shown in {school.timeZone}</p></header>
      <div className="ui-card p-5 sm:p-7"><LessonCalendar
          id={`family-lessons-${schoolId}`}
          lessons={school.lessons.map((lesson) => ({ lessonId: lesson.lesson_id, studentId: lesson.student_id, studentName: lesson.student_name, teacherName: lesson.teacher_name, productName: lesson.product_name, instrumentName: lesson.instrument_name, placeName: lesson.place_name, startsAt: lesson.starts_at, endsAt: lesson.ends_at, rescheduleAllowed: lesson.reschedule_allowed, pendingRequest: lesson.pending_request_id && lesson.pending_request_type && lesson.pending_request_status && lesson.pending_requested_at ? { id: lesson.pending_request_id, type: lesson.pending_request_type, status: lesson.pending_request_status, requestedAt: lesson.pending_requested_at } : null }))}
          rangeStart={rangeStart}
          rangeEnd={rangeEnd}
          timeZone={school.timeZone}
          schoolContact={{ name: school.name, phone: school.phone, email: school.email }}
        /></div>
    </section>) : <section><h2 className="font-display text-3xl">No upcoming lessons</h2><div className="ui-card mt-6 p-6 sm:p-8"><p className="text-sm leading-6 text-muted">No scheduled lessons were found for this family during the next three months.</p></div></section>}</div>
  </main>;
}
