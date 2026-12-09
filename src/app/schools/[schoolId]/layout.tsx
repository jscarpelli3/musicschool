import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AccountMenu } from "@/components/auth/account-menu";
import { SchoolManagementNav } from "@/components/schools/school-management-nav";
import { createClient } from "@/lib/supabase/server";
import { loadCurrentSchoolAccess } from "@/lib/auth/school-access";
import { loadOwnerApprovalSummary } from "@/lib/approvals/owner-approvals";
import { loadSchoolInvoiceSummary } from "@/lib/billing/school-invoices";
import { MdSettings } from "react-icons/md";
import { loadLessonCreationOptions } from "@/lib/scheduling/lesson-creation-options";
import { SchoolSectionFrame } from "@/components/schools/school-section-frame";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import { personDisplayName } from "@/lib/people/display-name";
import { addStudentAndPayer } from "./families/actions";

export const dynamic = "force-dynamic";

export default async function SchoolLayout({ children, params }: { children: ReactNode; params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  const supabase = await createClient();
  const { profileId, school, membership, capabilities } = await loadCurrentSchoolAccess(schoolId);
  if (!profileId) redirect(`/login?next=/schools/${schoolId}`);
  const [{ data: profile }, approvalSummary, invoiceSummary, studentsResult, familiesResult, peopleResult, teachersResult, billingLinksResult] = await Promise.all([
    supabase.from("profiles").select("avatar_url, avatar_path").eq("id", profileId).maybeSingle(),
    capabilities.has("school.approvals.review") ? loadOwnerApprovalSummary(supabase, schoolId) : Promise.resolve({ items: [], finishedItems: [], count: 0 }),
    capabilities.has("school.billing.manage") ? loadSchoolInvoiceSummary(supabase, schoolId, 20) : Promise.resolve({ invoices: [], attentionCount: 0 }),
    capabilities.has("school.workspace.view") ? supabase.from("students").select("person_id").eq("school_id", schoolId).in("enrollment_status", ["active", "prospect"]) : Promise.resolve({ data: [], error: null }),
    capabilities.has("school.workspace.view") ? supabase.from("billing_accounts").select("id,name,billing_contact_person_id").eq("school_id", schoolId).eq("status", "active").order("name") : Promise.resolve({ data: [], error: null }),
    capabilities.has("school.workspace.view") ? supabase.from("people").select("id,first_name,last_name,preferred_name,email").eq("school_id", schoolId).eq("status", "active") : Promise.resolve({ data: [], error: null }),
    capabilities.has("school.staff.directory_manage") ? supabase.from("teachers").select("person_id").eq("school_id", schoolId) : Promise.resolve({ data: [], error: null }),
    capabilities.has("school.workspace.view") ? supabase.from("billing_account_students").select("billing_account_id,student_id").eq("school_id", schoolId) : Promise.resolve({ data: [], error: null }),
  ]);
  const directoryError = studentsResult.error ?? familiesResult.error ?? peopleResult.error ?? teachersResult.error ?? billingLinksResult.error;
  if (directoryError) throw new Error(`School navigation directory could not load: ${directoryError.message}`);
  if (!school || !membership) notFound();
  const lessonCreationOptions = capabilities.has("school.lessons.manage") ? await loadLessonCreationOptions(supabase, schoolId, school.timezone) : undefined;
  const [{ data: avatar }, { data: logo }] = await Promise.all([
    profile?.avatar_path ? supabase.storage.from("avatars").createSignedUrl(profile.avatar_path, 3600) : Promise.resolve({ data: null }),
    school.logo_path ? supabase.storage.from("school-logos").createSignedUrl(school.logo_path, 3600) : Promise.resolve({ data: null }),
  ]);
  const avatarUrl = avatar?.signedUrl ?? profile?.avatar_url;
  const people = new Map((peopleResult.data ?? []).map((person) => [person.id, person]));
  const studentDirectory = (studentsResult.data ?? []).flatMap((student) => { const person = people.get(student.person_id); return person ? [{ id: person.id, label: personDisplayName(person) }] : []; }).sort((a, b) => a.label.localeCompare(b.label));
  const familyDirectory = (familiesResult.data ?? []).map((family) => ({ id: family.id, label: family.name }));
  const staffDirectory = (teachersResult.data ?? []).flatMap((teacher) => { const person = people.get(teacher.person_id); return person ? [{ id: person.id, label: personDisplayName(person) }] : []; }).sort((a, b) => a.label.localeCompare(b.label));
  const studentIdsByFamily = (billingLinksResult.data ?? []).reduce<Record<string,string[]>>((groups, link) => { (groups[link.billing_account_id] ??= []).push(link.student_id); return groups; }, {});
  const invoicePayers = familyDirectory.map((family) => ({
    id: family.id,
    name: family.label,
    students: (studentIdsByFamily[family.id] ?? []).flatMap((studentId) => {
      const person = people.get(studentId);
      return person ? [personDisplayName(person)] : [];
    }).sort((a, b) => a.localeCompare(b)),
  }));
  const existingPayers = (familiesResult.data ?? []).flatMap((family) => {
    const contact = people.get(family.billing_contact_person_id);
    return contact?.email ? [{ id: family.id, label: `${family.name} · ${personDisplayName(contact)}`, firstName: contact.first_name ?? "", lastName: contact.last_name ?? "", email: contact.email }] : [];
  });
  const unconnectedStudents = (studentsResult.data ?? []).flatMap((student) => {
    if ((billingLinksResult.data ?? []).some((link) => link.student_id === student.person_id)) return [];
    const person = people.get(student.person_id);
    return person ? [{ id: student.person_id, label: personDisplayName(person) }] : [];
  });
  return <div data-school-theme={school.theme_key} data-school-font={school.font_key} className="min-h-screen bg-canvas text-ink">
    <InstallPrompt />
    <SchoolSectionFrame schoolId={schoolId}>
    <div className="min-w-0 sm:grid sm:grid-cols-[18rem_minmax(0,1fr)]">
    <aside className="ct-line-right bg-canvas sm:sticky sm:top-0 sm:z-50 sm:max-h-dvh sm:self-start sm:overflow-y-auto sm:bg-surface/45 sm:[scrollbar-width:none] sm:[&::-webkit-scrollbar]:hidden">
    <div className="mx-auto max-w-7xl px-4 pt-5 sm:flex sm:min-h-dvh sm:flex-col sm:px-5 sm:pb-5 sm:pt-7">
      <header className="ct-line-bottom relative flex items-center justify-between gap-4 pb-6 sm:block">
        <div className="flex min-w-0 items-center gap-4 sm:block">
          <span className="relative grid size-16 shrink-0 place-items-center border border-line bg-surface sm:size-20">
            {logo?.signedUrl ? <img /* eslint-disable-line @next/next/no-img-element */ src={logo.signedUrl} alt={`${school.name} logo`} className="h-full w-full object-contain p-2" /> : <span className="grid h-full w-full place-items-center text-2xl font-semibold text-brand sm:text-3xl">{school.name.slice(0,1).toUpperCase()}</span>}
            {capabilities.has("school.setup.manage") ? <Link href={`/schools/${schoolId}/setup`} aria-label="School settings" title="School settings" className="absolute -bottom-1 -right-1 grid size-8 place-items-center rounded-full border border-line bg-canvas text-muted shadow-sm transition hover:border-brand hover:text-brand sm:size-9"><MdSettings aria-hidden="true" className="text-lg" /></Link> : null}
          </span>
          <span className="min-w-0 flex-1 sm:mt-4 sm:block sm:pr-0">
            <Link href={`/schools/${schoolId}`} className="block whitespace-normal break-normal font-display text-[clamp(1.5rem,4vw,2.25rem)] leading-tight hover:text-brand sm:text-2xl">{school.name}</Link>
          </span>
        </div>
        <div className="flex shrink-0 items-center justify-end gap-3 sm:hidden"><AccountMenu avatarUrl={avatarUrl} role={membership.role} /></div>
      </header>
      <div className="sm:min-h-0 sm:flex-1">
        <SchoolManagementNav schoolId={schoolId} timeZone={school.timezone} lessonCreationOptions={lessonCreationOptions} studentIdsByFamily={studentIdsByFamily} invoicePayers={invoicePayers} addFamilyAction={capabilities.has("school.billing.manage") ? addStudentAndPayer.bind(null, schoolId) : undefined} existingPayers={existingPayers} unconnectedStudents={unconnectedStudents} capabilities={[...capabilities]} students={studentDirectory} families={familyDirectory} staff={staffDirectory} recentApprovals={approvalSummary.items.map((item) => ({ id: item.id, kind: item.kind, status: item.status, teacherId: item.teacherId, studentId: item.studentId, teacher: item.teacher, student: item.student, detail: item.kind === "schedule_proposal" ? "Schedule change" : item.requestType === "cancellation" ? "Cancellation request" : "Reschedule request" }))} finishedApprovals={approvalSummary.finishedItems.map((item) => ({ id: item.id, kind: item.kind, status: item.status, teacherId: item.teacherId, studentId: item.studentId, teacher: item.teacher, student: item.student, detail: item.kind === "schedule_proposal" ? "Schedule change" : item.requestType === "cancellation" ? "Cancellation request" : "Reschedule request" }))} approvalCount={approvalSummary.count} recentInvoices={invoiceSummary.invoices.slice(0, 5)} invoiceCount={invoiceSummary.attentionCount} />
      </div>
      <div className="ct-line-top relative z-[60] mt-auto hidden pb-2 pt-6 sm:block">
        <AccountMenu avatarUrl={avatarUrl} role={membership.role} placement="sidebar" />
      </div>
    </div>
    </aside>
    <div className="min-w-0 overflow-x-clip">
    {children}
    </div>
    </div>
    </SchoolSectionFrame>
  </div>;
}
