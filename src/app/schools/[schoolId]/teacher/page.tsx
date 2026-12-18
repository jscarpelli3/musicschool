import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { LessonOutcomeForm } from "@/components/teacher/lesson-outcome-form";
import { TeacherScheduleCalendar } from "@/components/scheduling/teacher-schedule-calendar";
import { TeacherRescheduleControls } from "@/components/teacher/teacher-reschedule-controls";
import { TeacherCancellationReport } from "@/components/teacher/teacher-cancellation-report";
import { LessonProposalControls } from "@/components/teacher/lesson-proposal-controls";
import { WeeklyAvailabilityEditor } from "@/components/scheduling/weekly-availability-editor";
import { ProposalManagementControls } from "@/components/scheduling/proposal-management-controls";
import { ServiceAddressReveal } from "@/components/teacher/service-address-reveal";
import { loadTeacherCalendar, personDisplayName } from "@/lib/scheduling/teacher-calendar";
import { loadMySchoolCapabilities } from "@/lib/auth/school-capabilities";
import { lessonOutcomeDescriptor } from "@/lib/domain/state-descriptors";
import { lessonEventDescriptor } from "@/lib/scheduling/lesson-domain-contracts";
import { summarizeTeacherWorkspace } from "@/lib/teachers/teacher-workspace";
import { createClient } from "@/lib/supabase/server";
import { saveTeacherWeeklyAvailability } from "../availability-actions";
import { decideLessonProposal, recordTeacherLessonOutcome, reportTeacherCancellation, rescheduleTeacherLesson, revealAssignedLessonAddress } from "./actions";

export const dynamic = "force-dynamic";

export default async function TeacherPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId) redirect(`/login?next=/schools/${schoolId}/teacher`);

  const [{ data: school }, { data: membership }, { data: teacherPerson }, capabilities] = await Promise.all([
    supabase.from("schools").select("id, name, timezone").eq("id", schoolId).maybeSingle(),
    supabase.from("school_members").select("role").eq("school_id", schoolId).eq("profile_id", profileId).eq("status", "active").maybeSingle(),
    supabase.from("people").select("id, first_name, last_name, preferred_name").eq("school_id", schoolId).eq("profile_id", profileId).eq("status", "active").maybeSingle(),
    loadMySchoolCapabilities(schoolId),
  ]);
  if (!school || !membership) notFound();
  if (!capabilities.has("teacher.workspace.use")) redirect(`/schools/${schoolId}`);
  if (!teacherPerson) {
    return <main className="mx-auto min-h-screen max-w-5xl px-5 py-12 sm:px-8"><h1 className="font-display text-5xl">Teacher setup needed.</h1><p className="mt-5 max-w-xl text-sm leading-6 text-muted">Your login is active, but it is not linked to a teacher record at this school. Ask the school owner to finish your staff setup.</p></main>;
  }

  const { data: teacherSettings } = await supabase.from("teachers").select("scheduling_authority, can_manage_own_availability").eq("school_id", schoolId).eq("person_id", teacherPerson.id).maybeSingle();
  if (!teacherSettings) notFound();

  const now = new Date();
  const rangeStart = new Date(now.getTime() - 14 * 86_400_000).toISOString();
  const rangeEnd = new Date(now.getTime() + 90 * 86_400_000).toISOString();
  const schedule = await loadTeacherCalendar(supabase, schoolId, teacherPerson.id, { rangeStart, rangeEnd });
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: school.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  const currentAvailability = schedule.availability.filter((rule) => rule.effective_from <= today && (!rule.effective_until || rule.effective_until >= today)).map((rule) => ({ weekday: rule.weekday, start_time: rule.start_time.slice(0,5), end_time: rule.end_time.slice(0,5) }));
  const lessons = schedule.lessons;
  const proposals = schedule.pendingProposals.filter((proposal) => proposal.status === "pending_teacher");
  const studentById = new Map(Object.entries(schedule.studentNames));
  const productById = new Map(Object.entries(schedule.productNames));
  const placeById = new Map(Object.entries(schedule.placeDetails));
  const dateTime = new Intl.DateTimeFormat("en-US", { timeZone: school.timezone, weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
  const time = new Intl.DateTimeFormat("en-US", { timeZone: school.timezone, hour: "numeric", minute: "2-digit" });
  const nowMs = now.getTime();
  const workspaceSummary = summarizeTeacherWorkspace(lessons, school.timezone, now);
  const earliestLocalParts = new Intl.DateTimeFormat("sv-SE", { timeZone: school.timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const localPart = (type: string) => earliestLocalParts.find((part) => part.type === type)?.value ?? "";
  const earliestLocal = `${localPart("year")}-${localPart("month")}-${localPart("day")}T${localPart("hour")}:${localPart("minute")}`;
  const initialDate = earliestLocal.slice(0,10);
  const upcoming = lessons.filter((lesson) => new Date(lesson.ends_at).getTime() > nowMs && lesson.status === "scheduled");
  const recent = lessons.filter((lesson) => new Date(lesson.ends_at).getTime() <= nowMs || lesson.status !== "scheduled").reverse();
  const assignedStudents = workspaceSummary.assignedStudentIds.flatMap((studentId) => {
    const studentName = studentById.get(studentId);
    if (!studentName) return [];
    const studentLessons = lessons.filter((lesson) => lesson.student_id === studentId);
    const nextLesson = studentLessons.find((lesson) => lesson.status === "scheduled" && new Date(lesson.ends_at).getTime() > nowMs);
    const latestLesson = [...studentLessons].reverse().find((lesson) => new Date(lesson.starts_at).getTime() <= nowMs);
    return [{ id: studentId, name: studentName, nextLesson, latestLesson, noteCount: workspaceSummary.noteCountByStudent[studentId] ?? 0 }];
  }).sort((a, b) => a.name.localeCompare(b.name));
  const studentHref = (studentId: string) => `/schools/${schoolId}/teacher/students/${studentId}`;

  const lessonList = (rows: typeof lessons) => rows?.length ? (
    <div className="grid gap-3">
      {rows.map((lesson) => {
        const place = lesson.place_id ? placeById.get(lesson.place_id) : null;
        const canLog = lesson.status === "scheduled" && !lesson.outcome && new Date(lesson.ends_at).getTime() <= nowMs;
        return (
          <details id={`lesson-${lesson.id}`} key={lesson.id} className="group scroll-mt-6 rounded-control bg-surface p-4 transition hover:bg-surface/70 sm:px-5">
            <summary className="grid cursor-pointer list-none gap-2 sm:grid-cols-[10rem_1fr_auto] sm:items-baseline">
              <span className="text-sm text-muted">{dateTime.format(new Date(lesson.starts_at))}</span>
              <span><strong className="font-medium"><Link href={studentHref(lesson.student_id)} className="hover:text-brand">{studentById.get(lesson.student_id) ?? "Student"}</Link></strong><span className="mt-1 block text-sm text-muted">{productById.get(lesson.product_id) ?? "Lesson"} · {time.format(new Date(lesson.starts_at))}–{time.format(new Date(lesson.ends_at))}</span></span>
              <span className="text-sm text-brand">{lesson.outcome ? lessonOutcomeDescriptor(lesson.outcome).label : lessonEventDescriptor(lesson.status).label}</span>
            </summary>
            <div className="pt-5 sm:pl-40">
              <p className="text-sm text-muted">{place?.name ?? "Place not assigned"}{place?.details ? ` · ${place.details}` : ""}</p>
              {place?.kind === "student_home" ? <ServiceAddressReveal action={revealAssignedLessonAddress.bind(null, schoolId, lesson.id)} /> : null}
              {lesson.staff_notes ? <p className="mt-4 border-l border-line pl-4 text-sm leading-6">{lesson.staff_notes}</p> : null}
              {lesson.family_notes ? <div className="mt-4 border-l border-brand pl-4"><p className="text-xs text-brand">Shared with the family</p><p className="mt-1 text-sm leading-6">{lesson.family_notes}</p></div> : null}
              {lesson.status === "scheduled" && new Date(lesson.starts_at).getTime() > nowMs ? <TeacherRescheduleControls canSelfReschedule={teacherSettings.scheduling_authority === "manage_assigned_lessons"} earliestLocal={earliestLocal} rescheduleAction={rescheduleTeacherLesson.bind(null, schoolId, lesson.id)} /> : null}
              {lesson.status === "scheduled" && new Date(lesson.starts_at).getTime() > nowMs ? <TeacherCancellationReport action={reportTeacherCancellation.bind(null, schoolId, lesson.id)} /> : null}
              {canLog ? <LessonOutcomeForm action={recordTeacherLessonOutcome.bind(null, schoolId, lesson.id)} /> : null}
            </div>
          </details>
        );
      })}
    </div>
  ) : <p className="rounded-control bg-surface p-5 text-sm text-muted">No lessons in this section.</p>;

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-5 py-12 sm:px-8">
      <header><p className="text-sm text-muted">{school.name}</p><h1 className="mt-3 font-display text-5xl sm:text-6xl">Your teaching day.</h1><p className="mt-4 text-sm text-muted">{personDisplayName(teacherPerson)} · Times shown in {school.timezone}</p><nav className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label="Teacher workspace sections"><a href="#today" className="text-brand hover:underline">Today</a><a href="#schedule" className="text-brand hover:underline">Schedule</a><a href="#assigned-students" className="text-brand hover:underline">Assigned students</a><a href="#recent-lessons" className="text-brand hover:underline">Lessons to log</a></nav></header>
      <section id="today" className="ui-card mt-section scroll-mt-6 p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs uppercase tracking-[0.14em] text-brand">Today</p><h2 className="mt-2 font-display text-4xl">{new Intl.DateTimeFormat("en-US", { timeZone: school.timezone, weekday: "long", month: "long", day: "numeric" }).format(now)}</h2></div><p className="text-sm text-muted">{workspaceSummary.todayLessons.length} {workspaceSummary.todayLessons.length === 1 ? "lesson" : "lessons"}</p></div>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-control bg-surface p-5"><p className="text-xs uppercase tracking-[0.12em] text-muted">Today’s lessons</p><p className="mt-2 font-display text-4xl">{workspaceSummary.todayLessons.length}</p></div>
          <div className="rounded-control bg-surface p-5"><p className="text-xs uppercase tracking-[0.12em] text-muted">Waiting to log</p><p className="mt-2 font-display text-4xl">{workspaceSummary.readyToLog.length}</p></div>
          <div className="rounded-control bg-surface p-5"><p className="text-xs uppercase tracking-[0.12em] text-muted">Needs your decision</p><p className="mt-2 font-display text-4xl">{proposals.length}</p></div>
        </div>
        <div className="mt-6 grid gap-2">
          {workspaceSummary.todayLessons.length ? workspaceSummary.todayLessons.map((lesson) => <a key={lesson.id} href={`#lesson-${lesson.id}`} className="grid gap-1 rounded-control border border-line px-4 py-3 transition hover:border-brand sm:grid-cols-[7rem_1fr_auto] sm:items-center"><span className="font-medium">{time.format(new Date(lesson.starts_at))}</span><span>{studentById.get(lesson.student_id) ?? "Student"}<span className="ml-2 text-sm text-muted">{productById.get(lesson.product_id) ?? "Lesson"}</span></span><span className="text-sm text-brand">View lesson ↓</span></a>) : <p className="rounded-control bg-surface p-5 text-sm text-muted">No lessons are scheduled today.</p>}
        </div>
      </section>
      {proposals?.length ? <section id="lesson-proposals" className="ui-card mt-section scroll-mt-6 p-6 sm:p-8"><h2 className="font-display text-3xl">Needs your approval</h2><p className="mt-3 text-sm text-muted">These proposed lessons are outside your saved availability and are not on the calendar yet.</p><div className="mt-6 grid gap-3">{proposals.map((proposal)=><article key={proposal.id} className="rounded-control bg-surface p-5"><p className="font-medium"><Link href={studentHref(proposal.student_id)} className="hover:text-brand">{studentById.get(proposal.student_id)??"Student"}</Link> · {dateTime.format(new Date(proposal.proposed_starts_at))}</p><p className="mt-2 text-sm text-muted">{proposal.schedule_type==="weekly"?"Weekly proposal":"One-time lesson"} · {proposal.reason}</p><LessonProposalControls accept={decideLessonProposal.bind(null,schoolId,proposal.id,"accept")} decline={decideLessonProposal.bind(null,schoolId,proposal.id,"decline")} /></article>)}</div></section>:null}
      <div id="schedule" className="mt-section scroll-mt-6">
      <TeacherScheduleCalendar
        schoolId={schoolId}
        initialDate={initialDate}
        timezone={school.timezone}
        teacher={{ id: teacherPerson.id, name: personDisplayName(teacherPerson), isOwner: false }}
        schedule={schedule}
        contextLabel="My schedule"
        canReschedule
        rescheduleMode={teacherSettings.scheduling_authority === "manage_assigned_lessons" ? "apply" : "propose"}
        rescheduleAction={async ({ lessonId, localStart, reason }) => {
          "use server";
          return rescheduleTeacherLesson(schoolId, lessonId, localStart, reason);
        }}
        currentTimeMs={nowMs}
      />
      </div>
      {schedule.pendingProposals.some((proposal)=>proposal.status==="pending_owner"&&proposal.created_by===profileId)?<section id="my-pending-proposals" className="ui-card mt-section p-6 sm:p-8"><h2 className="font-display text-3xl">Your pending proposals</h2><div className="mt-5 grid gap-3">{schedule.pendingProposals.filter((proposal)=>proposal.status==="pending_owner"&&proposal.created_by===profileId).map((proposal)=><div key={proposal.id} className="rounded-control bg-surface p-5"><p className="font-medium"><Link href={studentHref(proposal.student_id)} className="hover:text-brand">{studentById.get(proposal.student_id)??"Student"}</Link> · {dateTime.format(new Date(proposal.proposed_starts_at))}</p><p className="mt-2 text-sm text-muted">Waiting for the owner. The original lesson remains scheduled.</p><ProposalManagementControls schoolId={schoolId} proposalId={proposal.id} localStart={proposal.proposed_local_start} reason={proposal.reason}/></div>)}</div></section>:null}
      <section className="ui-card mt-section p-6 sm:p-8"><h2 className="font-display text-3xl">Usual teaching hours</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-muted">Record the recurring times when lessons normally fit. These hours power Find an Opening; they do not move existing lessons or forbid an approved exception.</p><div className="mt-6">{teacherSettings.can_manage_own_availability ? <WeeklyAvailabilityEditor initialBlocks={currentAvailability} action={saveTeacherWeeklyAvailability.bind(null,schoolId,teacherPerson.id)} /> : <p className="rounded-control bg-surface p-4 text-sm text-muted">The school owner manages your usual teaching hours. Ask them to update these blocks.</p>}</div></section>
      <section id="assigned-students" className="mt-section scroll-mt-6"><div className="flex items-baseline justify-between gap-4"><div><h2 className="font-display text-3xl">Assigned students</h2><p className="mt-2 text-sm text-muted">Teaching history and notes for students who have lessons with you.</p></div><span className="text-sm text-muted">{assignedStudents.length}</span></div><div className="mt-6 grid gap-3 sm:grid-cols-2">{assignedStudents.length ? assignedStudents.map((student) => <Link key={student.id} href={studentHref(student.id)} className="ui-card group p-5 transition hover:border-brand"><div className="flex items-start justify-between gap-4"><h3 className="font-display text-2xl group-hover:text-brand">{student.name}</h3><span className="text-brand">→</span></div><p className="mt-3 text-sm text-muted">{student.nextLesson ? `Next: ${dateTime.format(new Date(student.nextLesson.starts_at))}` : student.latestLesson ? `Last lesson: ${dateTime.format(new Date(student.latestLesson.starts_at))}` : "No lesson time available"}</p><p className="mt-2 text-xs text-muted">{student.noteCount} {student.noteCount === 1 ? "lesson with notes" : "lessons with notes"}</p></Link>) : <p className="ui-card p-5 text-sm text-muted sm:col-span-2">Students appear here once a lesson is assigned to you.</p>}</div></section>
      <section className="mt-section"><div className="flex items-baseline justify-between gap-4"><h2 className="font-display text-3xl">Upcoming</h2><span className="text-sm text-muted">{upcoming.length}</span></div><div className="ui-card mt-6 p-4 sm:p-6">{lessonList(upcoming)}</div></section>
      <section id="recent-lessons" className="mt-section scroll-mt-6"><div className="flex items-baseline justify-between gap-4"><h2 className="font-display text-3xl">Recent and ready to log</h2><span className="text-sm text-muted">{recent.length}</span></div><div className="ui-card mt-6 p-4 sm:p-6">{lessonList(recent)}</div></section>
    </main>
  );
}
