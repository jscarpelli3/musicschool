"use client";

import { useRef, useState } from "react";
import { CalendarRange } from "./calendar-range";
import { LessonRequestControls } from "./lesson-request-controls";
import { LessonDrawerShell } from "@/components/ui/lesson-drawer-shell";
import { PortalRescheduleSlots } from "./portal-reschedule-slots";
import { PencilRule, SketchNoteMark } from "@/components/ui/sketch-accents";

export type LessonCalendarItem = {
  lessonId: string;
  studentId: string;
  studentName: string;
  teacherName: string;
  productName: string;
  instrumentName: string | null;
  placeName: string;
  familyNote: string | null;
  startsAt: string;
  endsAt: string;
  rescheduleAllowed: boolean;
  pendingRequest: {
    id: string;
    type: string;
    status: string;
    requestedAt: string;
  } | null;
};

type LessonCalendarProps = {
  id: string;
  lessons: readonly LessonCalendarItem[];
  rangeStart: Date;
  rangeEnd: Date;
  timeZone: string;
  schoolContact: { name: string; phone: string | null; email: string | null };
  readOnly?: boolean;
  previewSlotsByLesson?: Record<string, Array<{ teacher_id: string; teacher_name: string; starts_at: string; ends_at: string }>>;
};

export function LessonCalendar({
  id,
  lessons,
  rangeStart,
  rangeEnd,
  timeZone,
  schoolContact,
  readOnly = false,
  previewSlotsByLesson,
}: LessonCalendarProps) {
  const [selectedLesson, setSelectedLesson] =
    useState<LessonCalendarItem | null>(null);
  const [activeAction, setActiveAction] = useState<
    "reschedule" | "reschedule-request" | "cancellation" | null
  >(null);
  const [activeStudentId, setActiveStudentId] = useState<string | null>(null);
  const [submittedRequests, setSubmittedRequests] = useState<
    Record<string, NonNullable<LessonCalendarItem["pendingRequest"]>>
  >({});
  const openerRef = useRef<HTMLButtonElement | null>(null);
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  });
  const date = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const students = Array.from(
    new Map(lessons.map((lesson) => [lesson.studentId, lesson.studentName])).entries(),
  ).map(([id, name]) => ({ id, name }));
  const visibleLessons = activeStudentId
    ? lessons.filter((lesson) => lesson.studentId === activeStudentId)
    : lessons;

  function chooseStudent(studentId: string | null) {
    setActiveStudentId(studentId);
    setSelectedLesson(null);
    setActiveAction(null);
  }

  function openLesson(lesson: LessonCalendarItem, opener: HTMLButtonElement) {
    window.dispatchEvent(new Event("common-time:open-lesson-drawer"));
    openerRef.current = opener;
    setSelectedLesson(lesson);
    setActiveAction(null);
  }

  function closeLesson() {
    setSelectedLesson(null);
    setActiveAction(null);
    requestAnimationFrame(() => openerRef.current?.focus());
  }

  return (
    <>
      {students.length > 1 ? (
        <nav aria-label="Choose a student" className="mb-6 overflow-x-auto">
          <div className="flex min-w-max gap-1" role="tablist">
            <button type="button" role="tab" aria-selected={activeStudentId === null} onClick={() => chooseStudent(null)} className={`border-b-2 px-4 py-3 text-sm font-medium ${activeStudentId === null ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}>All students</button>
            {students.map((student) => <button key={student.id} type="button" role="tab" aria-selected={activeStudentId === student.id} onClick={() => chooseStudent(student.id)} className={`border-b-2 px-4 py-3 text-sm font-medium ${activeStudentId === student.id ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}>{student.name}</button>)}
          </div>
        </nav>
      ) : null}
      <CalendarRange
        id={id}
        items={visibleLessons}
        rangeStart={rangeStart}
        rangeEnd={rangeEnd}
        timeZone={timeZone}
        getItemDate={(lesson) => new Date(lesson.startsAt)}
        getItemKey={(lesson) => lesson.lessonId}
        emptyMonthLabel="No lessons this month"
        drawnRules
        renderItem={(lesson, { view }) => {
          const request = submittedRequests[lesson.lessonId] ?? lesson.pendingRequest;
          const cancellationRequested = request?.type === "cancellation";
          return (
          <button
            type="button"
            onClick={(event) => openLesson(lesson, event.currentTarget)}
            aria-label={`Open ${lesson.studentName}'s ${lesson.productName} lesson${lesson.familyNote ? ", note attached" : ""}`}
            className="block w-full text-left outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            {view === "agenda" ? (
              <article className="border-l-2 border-brand pl-4 transition-colors hover:border-ink">
                <p className="text-sm">
                  <span className="text-brand">
                    {time.format(new Date(lesson.startsAt))}
                  </span>{" "}
                  · {lesson.studentName}
                </p>
                <p className="mt-1 text-xs leading-5 text-muted">
                  {lesson.productName} with {lesson.teacherName}
                </p>
                <p className="text-xs leading-5 text-muted">
                  {lesson.placeName} · until{" "}
                  {time.format(new Date(lesson.endsAt))}
                </p>
                {lesson.familyNote ? <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-brand"><SketchNoteMark className="size-4" /> Note attached</span> : null}
                {cancellationRequested ? <span className="mt-2 inline-flex rounded-full border border-danger/40 bg-danger/10 px-2 py-1 text-[10px] font-medium uppercase tracking-[0.06em] text-danger">Cancellation requested</span> : null}
              </article>
            ) : (
              <article className="border-l-2 border-brand bg-surface px-2 py-2 transition-colors hover:border-ink hover:bg-surface/70">
                <p className="flex items-center justify-between gap-2 text-xs text-brand">
                  <span>{time.format(new Date(lesson.startsAt))}</span>
                  {lesson.familyNote ? <span aria-label="Note attached"><SketchNoteMark className="size-4 shrink-0" /></span> : null}
                </p>
                <p
                  className="mt-1 truncate text-xs text-ink"
                  title={lesson.studentName}
                >
                  {lesson.studentName}
                </p>
                <p
                  className="mt-1 truncate text-xs text-muted"
                  title={`${lesson.productName} with ${lesson.teacherName}`}
                >
                  {lesson.productName}
                </p>
                {cancellationRequested ? <p className="mt-1 text-[10px] font-medium leading-4 text-danger">Cancellation requested</p> : null}
              </article>
            )}
          </button>
          );
        }}
      />
      {selectedLesson ? (
        <LessonDrawerShell
          titleId={`${id}-lesson-title`}
          eyebrow="Lesson details"
          title={selectedLesson.studentName}
          onClose={closeLesson}
          surface="canvas"
        >
          <dl>
            <div className="py-5">
              <dt className="text-xs text-muted">Date</dt>
              <dd className="mt-2 text-sm">
                {date.format(new Date(selectedLesson.startsAt))}
              </dd>
            </div>
            <div className="py-5">
              <dt className="text-xs text-muted">Time</dt>
              <dd className="mt-2 text-sm">
                {time.format(new Date(selectedLesson.startsAt))}–
                {time.format(new Date(selectedLesson.endsAt))}
              </dd>
            </div>
            <div className="py-5">
              <dt className="text-xs text-muted">Lesson</dt>
              <dd className="mt-2 text-sm">{selectedLesson.productName}</dd>
            </div>
            <div className="py-5">
              <dt className="text-xs text-muted">Instrument</dt>
              <dd className="mt-2 text-sm">
                {selectedLesson.instrumentName ?? "Not recorded"}
              </dd>
            </div>
            <div className="py-5">
              <dt className="text-xs text-muted">Teacher</dt>
              <dd className="mt-2 text-sm">{selectedLesson.teacherName}</dd>
            </div>
            <div className="py-5">
              <dt className="text-xs text-muted">Place</dt>
              <dd className="mt-2 text-sm">{selectedLesson.placeName}</dd>
            </div>
            {selectedLesson.familyNote ? <div className="py-5"><dt className="text-xs text-brand">Note from your teacher</dt><dd className="mt-2 whitespace-pre-wrap text-sm leading-6">{selectedLesson.familyNote}</dd></div> : null}
          </dl>
          {!selectedLesson.pendingRequest && !submittedRequests[selectedLesson.lessonId] ? (
            <><PencilRule className="mt-8 h-3 w-full text-line" /><section className="mt-5">
              <h3 className="font-display text-2xl">Change this lesson</h3>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setActiveAction(activeAction === "reschedule" ? null : "reschedule")}
                  className={`rounded-control border px-4 py-3 text-left text-sm font-medium transition ${activeAction === "reschedule" ? "border-brand bg-brand/10" : "border-line hover:border-brand"}`}
                >
                  Reschedule this lesson
                </button>
                {!readOnly ? <button
                  type="button"
                  onClick={() => setActiveAction("cancellation")}
                  className="rounded-control border border-line px-4 py-3 text-left text-sm font-medium transition hover:border-brand"
                >
                  Cancel this lesson
                </button> : null}
              </div>
            </section></>
          ) : null}
          {activeAction === "reschedule" ? <PortalRescheduleSlots
            lessonId={selectedLesson.lessonId}
            timeZone={timeZone}
            disabled={
              !selectedLesson.rescheduleAllowed ||
              Boolean(
                submittedRequests[selectedLesson.lessonId] ??
                  selectedLesson.pendingRequest,
              )
            }
            previewSlots={readOnly ? (previewSlotsByLesson?.[selectedLesson.lessonId] ?? []) : undefined}
            onRequestDifferentTime={!readOnly ? () => setActiveAction("reschedule-request") : undefined}
          /> : null}
          {!readOnly ? <LessonRequestControls
            lessonId={selectedLesson.lessonId}
            timeZone={timeZone}
            schoolContact={schoolContact}
            pendingRequest={
              submittedRequests[selectedLesson.lessonId] ??
              selectedLesson.pendingRequest
            }
            requestedAction={activeAction === "reschedule-request" ? "reschedule" : activeAction === "cancellation" ? "cancellation" : null}
            onActionDismissed={() => setActiveAction(null)}
            onRequestSubmitted={(request) =>
              setSubmittedRequests((current) => ({
                ...current,
                [selectedLesson.lessonId]: request,
              }))
            }
          /> : null}
        </LessonDrawerShell>
      ) : null}
    </>
  );
}
