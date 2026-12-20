import { OwnerPlanner } from "@/components/planner/owner-planner";
import type { TeacherCalendarData } from "@/lib/scheduling/teacher-calendar";
import type { LessonCreationOptions } from "./lesson-creation-dialog";

export function TeacherScheduleCalendar({
  schoolId,
  initialDate,
  timezone,
  teacher,
  schedule,
  contextLabel,
  canReschedule = false,
  currentTimeMs,
  lessonCreationOptions,
  rescheduleMode,
  rescheduleAction,
  proposalHref,
}: {
  schoolId: string;
  initialDate: string;
  timezone: string;
  teacher: { id: string; name: string; isOwner: boolean };
  schedule: TeacherCalendarData;
  contextLabel: string;
  canReschedule?: boolean;
  currentTimeMs: number;
  lessonCreationOptions?: LessonCreationOptions;
  rescheduleMode?: "apply" | "propose";
  rescheduleAction?: (input: { lessonId: string; localStart: string; reason: string }) => Promise<{ ok: boolean; message: string }>;
  proposalHref?: string;
}) {
  return <OwnerPlanner
    schoolId={schoolId}
    currentTimeMs={currentTimeMs}
    canReschedule={canReschedule}
    initialDate={initialDate}
    timezone={timezone}
    teachers={[teacher]}
    studentNames={schedule.studentNames}
    studentDetails={Object.fromEntries(Object.entries(schedule.studentNames).map(([id, name]) => [id, { name, email: null, phone: null, contacts: [], payers: [] }]))}
    productNames={schedule.productNames}
    instrumentNames={schedule.instrumentNames}
    placeDetails={schedule.placeDetails}
    availability={schedule.availability}
    lessons={schedule.lessons.map((lesson) => ({
      ...lesson,
      teacher_id: teacher.id,
      billing_service_date: lesson.starts_at.slice(0, 10),
      can_reschedule: canReschedule && lesson.reschedule_allowed && lesson.status === "scheduled" && new Date(lesson.starts_at).getTime() > currentTimeMs,
      can_mark_reschedule: false,
    }))}
    pendingProposals={schedule.pendingProposals.map((item) => ({ ...item, href: proposalHref ?? (item.status === "pending_teacher" ? `/schools/${schoolId}/teacher#lesson-proposals` : `/schools/${schoolId}/teacher#my-pending-proposals`) }))}
    contextLabel={contextLabel}
    showTeacherFilter={false}
    showAvailabilityLabels={false}
    lessonCreationOptions={lessonCreationOptions}
    finderSize="detail"
    showLessonFinder={false}
    studentRecordBasePath={`/schools/${schoolId}/teacher/students`}
    teacherRecordBasePath={null}
    rescheduleMode={rescheduleMode}
    rescheduleAction={rescheduleAction}
  />;
}
