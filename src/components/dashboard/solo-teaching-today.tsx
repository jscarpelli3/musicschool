import Link from "next/link";
import { LessonOutcomeForm } from "@/components/teacher/lesson-outcome-form";
import { SectionHeading } from "@/components/ui/section-heading";
import { recordTeacherLessonOutcome } from "@/app/schools/[schoolId]/teacher/actions";

type TeachingLesson = {
  id: string;
  studentId: string;
  studentName: string;
  productName: string;
  placeName: string;
  startsAt: string;
  endsAt: string;
  outcome: string | null;
};

export function SoloTeachingToday({ schoolId, timezone, nowMs, lessons }: { schoolId: string; timezone: string; nowMs: number; lessons: TeachingLesson[] }) {
  const time = new Intl.DateTimeFormat("en-US", { timeZone: timezone, hour: "numeric", minute: "2-digit" });
  const waiting = lessons.filter((lesson) => !lesson.outcome && new Date(lesson.endsAt).getTime() <= nowMs);
  const finished = lessons.filter((lesson) => lesson.outcome || new Date(lesson.endsAt).getTime() <= nowMs).length;
  const next = lessons.find((lesson) => !lesson.outcome && new Date(lesson.endsAt).getTime() > nowMs);

  return <section className="ui-card p-4 sm:p-8">
    <div className="mr-10 flex flex-wrap items-end justify-between gap-4">
      <SectionHeading kind="calendar" eyebrow="Teaching today" title={next ? `${next.studentName} is next` : lessons.length ? "Today’s teaching is wrapped" : "No lessons today"} description={next ? `${time.format(new Date(next.startsAt))}–${time.format(new Date(next.endsAt))} · ${next.productName}` : lessons.length ? "Review the day or finish any lesson logs below." : "Your teaching schedule is clear."} />
      {lessons.length ? <p className="text-sm text-muted"><strong className="font-medium text-ink">{finished} of {lessons.length}</strong> finished · {waiting.length} {waiting.length === 1 ? "log" : "logs"} waiting</p> : null}
    </div>
    {lessons.length ? <div className="mt-6 grid gap-3 border-t border-line pt-6">
      {lessons.map((lesson) => {
        const elapsed = new Date(lesson.endsAt).getTime() <= nowMs;
        const canLog = elapsed && !lesson.outcome;
        return <details key={lesson.id} open={canLog} className="group rounded-control bg-surface p-4 sm:px-5">
          <summary className="grid cursor-pointer list-none gap-2 sm:grid-cols-[7rem_1fr_auto] sm:items-center">
            <span className="font-medium">{time.format(new Date(lesson.startsAt))}</span>
            <span><Link href={`/schools/${schoolId}/students/${lesson.studentId}`} className="font-medium hover:text-brand">{lesson.studentName}</Link><span className="mt-1 block text-sm text-muted">{lesson.productName} · {lesson.placeName}</span></span>
            <span className={`text-sm ${canLog ? "text-brand" : "text-muted"}`}>{lesson.outcome ? "Logged" : canLog ? "Log lesson ↓" : "Upcoming"}</span>
          </summary>
          {canLog ? <LessonOutcomeForm action={recordTeacherLessonOutcome.bind(null, schoolId, lesson.id)} /> : null}
        </details>;
      })}
    </div> : null}
  </section>;
}
