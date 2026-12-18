"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { QuickView } from "@/components/ui/quick-view";
import { LessonCreationDialog, type LessonCreationOptions } from "@/components/scheduling/lesson-creation-dialog";
import { teachingModeFor } from "@/lib/schools/teaching-mode";
import { MdHistory } from "react-icons/md";
import { reportSchoolCancellation, rescheduleOwnerLesson, setLessonReschedulePermission } from "@/app/schools/[schoolId]/dashboard-actions";
import { LessonChangeReport } from "@/components/lessons/lesson-change-report";
import { LessonOutcomeForm } from "@/components/teacher/lesson-outcome-form";
import { recordTeacherLessonOutcome } from "@/app/schools/[schoolId]/teacher/actions";
import { lessonEventDescriptor, rescheduleReasonLabel } from "@/lib/scheduling/lesson-domain-contracts";
import { RescheduleConfirmation, type RescheduleProposal } from "./lesson-reschedule-controls";
import { SectionHeading } from "@/components/ui/section-heading";
import { LessonOpeningFinder } from "@/components/scheduling/lesson-opening-finder";
import { AppSelect } from "@/components/ui/app-select";
import { AddFamilyDialog } from "@/components/families/add-family-dialog";
import type { AddFamilyState } from "@/app/schools/[schoolId]/families/actions";
import { PrepareInvoiceLauncher, type InvoicePayerChoice } from "@/components/billing/prepare-invoice-launcher";
import { LessonDrawerShell } from "@/components/ui/lesson-drawer-shell";
import "./owner-planner.css";

type Teacher = { id: string; name: string; isOwner: boolean };
type Availability = {
  id: string;
  teacher_id: string;
  weekday: number;
  start_time: string;
  end_time: string;
  effective_from: string;
  effective_until: string | null;
};
type Lesson = {
  id: string;
  product_id: string;
  instrument_id: string | null;
  teacher_id: string;
  student_id: string;
  starts_at: string;
  ends_at: string;
  status: string;
  notes: string | null;
  place_id: string;
  billing_service_date: string;
  can_reschedule: boolean;
  can_mark_reschedule: boolean;
  reschedule_allowed: boolean;
  reschedule_blocked_reason: string | null;
  reschedule_reason_code: string | null;
  reschedule_reason_detail: string | null;
};

export type CalendarProposal = {
  id: string;
  teacher_id: string;
  student_id: string;
  proposed_starts_at: string;
  proposed_ends_at: string;
  status: "pending_teacher" | "pending_owner";
  proposal_kind: string;
  schedule_type: string;
  href: string;
};

type StudentDetail = {
  name: string;
  email: string | null;
  phone: string | null;
  contacts: Array<{
    name: string;
    relationship: string;
    isPrimary: boolean;
    isBillingContact: boolean;
    email: string | null;
    phone: string | null;
  }>;
  payers: Array<{
    accountId?: string;
    accountName: string;
    name: string;
    email: string | null;
    phone: string | null;
    selfPaying: boolean;
    relationship: string;
  }>;
};

type Props = {
  schoolId: string;
  canReschedule: boolean;
  canCollectPayment?: boolean;
  paidLessonIds?: string[];
  initialDate: string;
  timezone: string;
  teachers: Teacher[];
  studentNames: Record<string, string>;
  studentDetails: Record<string, StudentDetail>;
  productNames: Record<string, string>;
  instrumentNames: Record<string, string>;
  placeDetails: Record<string, { name: string; details: string | null }>;
  availability: Availability[];
  lessons: Lesson[];
  pendingProposals?: CalendarProposal[];
  contextLabel?: string;
  showTeacherFilter?: boolean;
  showAvailabilityLabels?: boolean;
  lessonCreationOptions?: LessonCreationOptions;
  finderSize?: "dashboard" | "directory" | "detail";
  showLessonFinder?: boolean;
  initialTeacherId?: string;
  allowAllTeachers?: boolean;
  rescheduleMode?: "apply" | "propose";
  rescheduleAction?: (input: { lessonId: string; localStart: string; reason: string }) => Promise<{ ok: boolean; message: string }>;
  initialLessonId?: string;
  currentTimeMs?: number;
  addFamilyAction?: (state: AddFamilyState, formData: FormData) => Promise<AddFamilyState>;
  existingPayers?: Array<{ id: string; label: string; firstName: string; lastName: string; email: string }>;
  unconnectedStudents?: Array<{ id: string; label: string }>;
  invoicePayers?: InvoicePayerChoice[];
  quickActionsTargetId?: string;
  studentRecordBasePath?: string;
  teacherRecordBasePath?: string | null;
};

type LessonWithParts = Lesson & { start: ReturnType<typeof zonedParts>; end: ReturnType<typeof zonedParts> };
type RescheduleNotice = { id: string; message: string };
type CreationSlot = { dateKey: string; time: string; teacherId: string; minutes: number; productId?: string; pointerX?: number };

const views = ["day", "week", "month"] as const;
type View = (typeof views)[number];
const dayMs = 86_400_000;
const timelineStart = 8 * 60;
const timelineEnd = 20 * 60;

function fromKey(key: string) {
  return new Date(`${key}T12:00:00`);
}

function key(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * dayMs);
}

function weekDates(anchor: Date) {
  const mondayOffset = anchor.getDay() === 0 ? -6 : 1 - anchor.getDay();
  const monday = addDays(anchor, mondayOffset);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

function monthDates(anchor: Date) {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 12);
  const gridStart = addDays(first, -first.getDay());
  return Array.from({ length: 42 }, (_, index) => addDays(gridStart, index));
}

function zonedParts(iso: string, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "0";
  return {
    dateKey: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

function clock(minutes: number) {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const suffix = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function studentInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return Array.from(parts[0]).slice(0, 2).join("").toUpperCase();
  return `${Array.from(parts[0])[0] ?? ""}${Array.from(parts.at(-1) ?? "")[0] ?? ""}`.toUpperCase();
}

function timeMinutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

export function OwnerPlanner({
  schoolId,
  canReschedule,
  canCollectPayment = false,
  paidLessonIds = [],
  initialDate,
  timezone,
  teachers,
  studentNames,
  studentDetails,
  productNames,
  instrumentNames,
  placeDetails,
  availability,
  lessons,
  pendingProposals = [],
  contextLabel = "School planner",
  showTeacherFilter = true,
  showAvailabilityLabels = true,
  lessonCreationOptions,
  finderSize = "dashboard",
  showLessonFinder = true,
  initialTeacherId = "all",
  allowAllTeachers = true,
  rescheduleMode = "apply",
  rescheduleAction,
  initialLessonId,
  currentTimeMs = 0,
  addFamilyAction,
  existingPayers = [],
  unconnectedStudents = [],
  invoicePayers = [],
  quickActionsTargetId,
  studentRecordBasePath,
  teacherRecordBasePath,
}: Props) {
  const router = useRouter();
  const resolvedStudentRecordBasePath = studentRecordBasePath ?? `/schools/${schoolId}/students`;
  const resolvedTeacherRecordBasePath = teacherRecordBasePath === null ? null : teacherRecordBasePath ?? `/schools/${schoolId}/staff`;
  const [view, setView] = useState<View>("week");
  const [anchorKey, setAnchorKey] = useState(initialDate);
  const soloTeaching = teachingModeFor(teachers) === "solo";
  const [selectedTeacherId, setTeacherId] = useState(initialTeacherId);
  const teacherId = soloTeaching ? teachers[0].id : selectedTeacherId;
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(initialLessonId ?? null);
  const [rescheduleLessonId, setRescheduleLessonId] = useState<string | null>(null);
  const [dragCandidate, setDragCandidate] = useState<RescheduleProposal | null>(null);
  const [proposal, setProposal] = useState<RescheduleProposal | null>(null);
  const [dropError, setDropError] = useState<string | null>(null);
  const [rescheduleNotices, setRescheduleNotices] = useState<RescheduleNotice[]>([]);
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [proposedPlaceId, setProposedPlaceId] = useState("");
  const [allowOutsideAvailability, setAllowOutsideAvailability] = useState(false);
  const [creationSlot, setCreationSlot] = useState<CreationSlot | null>(null);
  const [creatingLesson, setCreatingLesson] = useState(false);
  const [expandedWeek, setExpandedWeek] = useState(false);
  const [layoutSwitchAnimating, setLayoutSwitchAnimating] = useState(false);
  const [quickActionsTarget, setQuickActionsTarget] = useState<HTMLElement | null>(null);
  const layoutSwitchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const compactInitialized = useRef(false);
  const anchor = fromKey(anchorKey);

  useEffect(() => {
    if (!quickActionsTargetId) return;
    const frame=window.requestAnimationFrame(()=>setQuickActionsTarget(document.getElementById(quickActionsTargetId)));
    return()=>window.cancelAnimationFrame(frame);
  }, [quickActionsTargetId]);

  useEffect(() => () => {
    if (layoutSwitchTimer.current) clearTimeout(layoutSwitchTimer.current);
  }, []);

  useEffect(() => {
    let frame: number | null = null;
    try {
      const storedExpandedWeek = window.localStorage.getItem(`lessons:planner:${schoolId}:week-density`) === "expanded";
      frame = requestAnimationFrame(() => setExpandedWeek(storedExpandedWeek));
    } catch {
      // The planner still works when storage is unavailable or blocked.
    }
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [schoolId]);

  const lessonDetails = useMemo(
    () => lessons.map((lesson) => ({ ...lesson, start: zonedParts(lesson.starts_at, timezone), end: zonedParts(lesson.ends_at, timezone) })),
    [lessons, timezone],
  );
  const proposalDetails = useMemo(
    () => pendingProposals.map((item) => ({ ...item, start: zonedParts(item.proposed_starts_at, timezone), end: zonedParts(item.proposed_ends_at, timezone) })),
    [pendingProposals, timezone],
  );
  const selectedLesson = lessonDetails.find((lesson) => lesson.id === selectedLessonId) ?? null;
  const rescheduleLesson = lessonDetails.find((lesson) => lesson.id === rescheduleLessonId) ?? null;

  useEffect(() => {
    if (!initialLessonId) return;
    const frame = window.requestAnimationFrame(() => setSelectedLessonId(initialLessonId));
    return () => window.cancelAnimationFrame(frame);
  }, [initialLessonId]);

  useEffect(() => {
    const selectLesson = (event: Event) => {
      const lessonId = (event as CustomEvent<{ lessonId?: string }>).detail?.lessonId;
      if (lessonId && lessonDetails.some((lesson) => lesson.id === lessonId)) setSelectedLessonId(lessonId);
    };
    window.addEventListener("common-time:select-lesson", selectLesson);
    return () => window.removeEventListener("common-time:select-lesson", selectLesson);
  }, [lessonDetails]);

  useEffect(() => {
    const reset = () => {
      setCreationSlot(null);
      setCreatingLesson(false);
      setSelectedLessonId(null);
      setRescheduleLessonId(null);
      setProposal(null);
      setDragCandidate(null);
      setDropError(null);
      setRescheduleReason("");
      setAllowOutsideAvailability(false);
    };
    window.addEventListener("common-time:reset-planner", reset);
    return () => window.removeEventListener("common-time:reset-planner", reset);
  }, []);

  useEffect(() => {
    if (!selectedLessonId) return;
    window.dispatchEvent(new Event("common-time:open-lesson-drawer"));
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setSelectedLessonId(null);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selectedLessonId]);

  useEffect(() => {
    if (!rescheduleLessonId) return;
    function cancelOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") cancelReschedule();
    }
    window.addEventListener("keydown", cancelOnEscape);
    return () => window.removeEventListener("keydown", cancelOnEscape);
  }, [rescheduleLessonId]);

  useEffect(() => {
    if (!creatingLesson) return;
    function cancelOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setCreatingLesson(false);
    }
    window.addEventListener("keydown", cancelOnEscape);
    return () => window.removeEventListener("keydown", cancelOnEscape);
  }, [creatingLesson]);

  useEffect(() => {
    const compact = window.matchMedia("(max-width: 639px)");
    let frame: number | null = null;
    function initializeCompactPlanner(event: MediaQueryListEvent | MediaQueryList) {
      if (!event.matches || compactInitialized.current) return;
      compactInitialized.current = true;
      frame = requestAnimationFrame(() => {
        setView("day");
        if (initialTeacherId !== "" && teachers[0]) setTeacherId(teachers[0].id);
      });
    }
    initializeCompactPlanner(compact);
    compact.addEventListener("change", initializeCompactPlanner);
    return () => {
      compact.removeEventListener("change", initializeCompactPlanner);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [initialTeacherId, teachers]);

  const visibleTeachers = teacherId === "all" ? teachers : teachers.filter((teacher) => teacher.id === teacherId);
  const activeTeacherIds = new Set(visibleTeachers.map((teacher) => teacher.id));

  function move(direction: -1 | 1) {
    const next = new Date(anchor);
    if (view === "day") next.setDate(next.getDate() + direction);
    if (view === "week") next.setDate(next.getDate() + direction * 7);
    if (view === "month") next.setMonth(next.getMonth() + direction, 1);
    setAnchorKey(key(next));
  }

  function beginReschedule(lesson: LessonWithParts, keepCalendarPosition = false) {
    setCreatingLesson(false);
    setSelectedLessonId(null);
    setRescheduleLessonId(lesson.id);
    setProposal(null);
    setDragCandidate(null);
    setDropError(null);
    setRescheduleReason("");
    setProposedPlaceId(lesson.place_id);
    setAllowOutsideAvailability(false);
    if (!keepCalendarPosition) {
      setAnchorKey(lesson.start.dateKey);
      const compact = window.matchMedia("(max-width: 639px)").matches;
      setTeacherId(compact ? lesson.teacher_id : "all");
      if (view === "month") setView(compact ? "day" : "week");
    }
    requestAnimationFrame(() => document.getElementById("school-calendar")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  function cancelReschedule() {
    setRescheduleLessonId(null);
    setProposal(null);
    setDragCandidate(null);
    setDropError(null);
    setRescheduleReason("");
    setAllowOutsideAvailability(false);
  }

  function toggleCreationMode() {
    if (creatingLesson) {
      setCreatingLesson(false);
      return;
    }
    setSelectedLessonId(null);
    cancelReschedule();
    setCreatingLesson(true);
    if (view === "month") setView(window.matchMedia("(max-width: 639px)").matches ? "day" : "week");
  }

  function submitReschedule() {
    if (!rescheduleLesson || !proposal) return Promise.resolve({ ok: false, message: "Choose a destination first." });
    if (!proposal.valid && !(rescheduleAction && proposal.issue === "Outside this teacher’s availability.") && !(allowOutsideAvailability && proposal.issue === "Outside this teacher’s availability.")) {
      return Promise.resolve({ ok: false, message: proposal.issue ?? "Choose an available time." });
    }
    const [reasonCode, reasonDetail = ""] = rescheduleReason.split("::", 2);
    if (!reasonCode || (reasonCode === "other" && !reasonDetail.trim())) {
      return Promise.resolve({ ok: false, message: "Select a reason for the change." });
    }
    const localStart = `${proposal.dateKey}T${String(Math.floor(proposal.minutes / 60)).padStart(2, "0")}:${String(proposal.minutes % 60).padStart(2, "0")}`;
    if (rescheduleAction) return rescheduleAction({ lessonId: rescheduleLesson.id, localStart, reason: rescheduleReason });
    return rescheduleOwnerLesson(schoolId, {
      lessonId: rescheduleLesson.id,
      teacherId: proposal.teacherId,
      placeId: proposedPlaceId || rescheduleLesson.place_id,
      localStart,
      reason: rescheduleReason,
      allowOutsideAvailability,
    });
  }

  const title = view === "day"
    ? new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(anchor)
    : view === "week"
      ? `${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(weekDates(anchor)[0])} — ${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(weekDates(anchor)[6])}`
      : new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(anchor);
  const todayAnchor = fromKey(initialDate);
  const showingCurrentPeriod = view === "day"
    ? anchorKey === initialDate
    : view === "week"
      ? key(weekDates(anchor)[0]) === key(weekDates(todayAnchor)[0])
      : anchor.getFullYear() === todayAnchor.getFullYear() && anchor.getMonth() === todayAnchor.getMonth();

  const lessonFinderAction = lessonCreationOptions ? <LessonOpeningFinder size={finderSize} options={lessonCreationOptions} timeZone={timezone} onChoose={(opening) => { setCreatingLesson(false); setCreationSlot({ ...opening, minutes: timeMinutes(opening.time) }); }} onManualAdd={() => { setCreatingLesson(false); setCreationSlot({ dateKey: lessonCreationOptions.today, time: "", teacherId: "", minutes: 0 }); }} onBrowseSchedule={() => { setCreatingLesson(true); if (view === "month") setView(window.matchMedia("(max-width: 639px)").matches ? "day" : "week"); requestAnimationFrame(() => document.getElementById("school-calendar")?.scrollIntoView({ behavior: "smooth", block: "start" })); }} /> : null;
  const quickActions=lessonCreationOptions&&showLessonFinder?<div className={`items-stretch gap-2 sm:gap-4 ${quickActionsTargetId?"grid grid-cols-2 md:grid-cols-4":addFamilyAction?"mb-10 grid grid-cols-2 md:grid-cols-4":"mb-10 flex justify-center"}`}>
      {addFamilyAction ? lessonFinderAction : <div className={finderSize === "detail" ? "w-[min(22rem,100%)]" : "w-[min(34rem,100%)]"}>{lessonFinderAction}</div>}
      {addFamilyAction ? <AddFamilyDialog action={addFamilyAction} triggerLabel="Add student" largeKind="student" existingPayers={existingPayers} unconnectedStudents={unconnectedStudents} /> : null}
      {addFamilyAction ? <AddFamilyDialog action={addFamilyAction} triggerLabel="Add payer" largeKind="payer" existingPayers={existingPayers} unconnectedStudents={unconnectedStudents} /> : null}
      {addFamilyAction ? <PrepareInvoiceLauncher schoolId={schoolId} payers={invoicePayers} variant="dashboard" /> : null}
    </div>:null;

  return (
    <>
    {quickActionsTargetId?quickActionsTarget&&quickActions?createPortal(quickActions,quickActionsTarget):null:quickActions}
    <section id="school-calendar" className="ui-card relative scroll-mt-6 overflow-hidden">
      <div className="planner-calendar-chrome pt-2">
      <div className="grid gap-4 px-5 pt-6 pb-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end sm:px-7">
        <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
          <SectionHeading kind="calendar" eyebrow={contextLabel} title={title} />
          <div className="planner-view-choices flex h-7 items-center gap-1" role="group" aria-label="Planner view">
            {views.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={view === option}
                onClick={() => setView(option)}
                className={`h-7 rounded-control px-2 py-0.5 text-[11px] capitalize transition hover:-translate-y-px ${view === option ? "bg-surface text-ink" : "text-muted hover:bg-surface/60 hover:text-ink"}`}
              >{option}</button>
            ))}
          </div>
        </div>
        {lessonCreationOptions ? (
          <button
            type="button"
            aria-pressed={creatingLesson}
            onClick={toggleCreationMode}
            className={`h-7 w-fit rounded-control border px-2.5 py-0.5 text-[11px] transition hover:-translate-y-px ${creatingLesson ? "border-brand bg-brand text-canvas" : "border-brand text-brand hover:bg-brand hover:text-canvas"}`}
          >
            <span aria-hidden="true" className="mr-1 text-xs">+</span>{creatingLesson ? "Cancel adding" : "Add lesson"}
          </button>
        ) : null}
      </div>

      <div className="mx-4 grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 pb-3 sm:mx-7 sm:grid-cols-[1fr_auto_1fr] sm:pb-2">
        <div className="min-w-0">{showTeacherFilter && !soloTeaching ? <div className="flex max-w-xl items-center gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Calendar teacher display</span>
            <AppSelect aria-label="Calendar teacher display" value={teacherId} onChange={(event) => setTeacherId(event.target.value)} className="planner-teacher-select h-9 w-full rounded-control px-3 text-sm font-medium text-ink outline-none ring-1 ring-line/60 transition focus:ring-brand">
              {initialTeacherId === "" ? <option value="">Choose a teacher</option> : null}
              {allowAllTeachers ? <option value="all">All teachers</option> : null}
              {teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}{teacher.isOwner ? " · you" : ""}</option>)}
            </AppSelect>
          </label>
          {view === "week" && visibleTeachers.length > 0 ? (
            <button
              type="button"
              aria-label={expandedWeek ? "Use compact teacher columns" : "Expand every teacher column"}
              title={expandedWeek ? "Compact teacher columns" : "Expand every teacher column"}
              aria-pressed={expandedWeek}
              onClick={() => {
                if (layoutSwitchTimer.current) clearTimeout(layoutSwitchTimer.current);
                setLayoutSwitchAnimating(true);
                setExpandedWeek((current) => {
                  const next = !current;
                  try {
                    window.localStorage.setItem(`lessons:planner:${schoolId}:week-density`, next ? "expanded" : "compact");
                  } catch {
                    // Keep the in-memory preference when storage is unavailable.
                  }
                  return next;
                });
                layoutSwitchTimer.current = setTimeout(() => setLayoutSwitchAnimating(false), 540);
              }}
              className="planner-column-switch"
              data-expanded={expandedWeek}
              data-animating={layoutSwitchAnimating}
            >
              <span className="planner-column-switch-thumb" aria-hidden="true">
                <span /><span /><span />
              </span>
              <span className="planner-column-switch-label" aria-hidden="true">{expandedWeek ? "Expanded" : "Compact"}</span>
            </button>
          ) : null}
          {expandedWeek && view === "week" && visibleTeachers.length > 0 ? <span className="min-w-0 text-[11px] italic leading-4 text-muted">{visibleTeachers.length === 1 ? "Wider days; scroll across the week." : "Full teacher columns; scroll across the week."}</span> : null}
        </div> : null}</div>
        <div className="text-center">{!showingCurrentPeriod ? <button type="button" onClick={() => setAnchorKey(initialDate)} className="text-xs text-brand hover:text-brand-hover">
          {view === "day" ? "Jump back to today" : view === "week" ? "Jump back to this week" : "Jump back to this month"}
        </button> : null}</div>
        <div className="flex items-center justify-end gap-4">
          <button type="button" onClick={() => move(-1)} className="text-action text-xs text-muted hover:text-ink">← Previous</button>
          <button type="button" onClick={() => move(1)} className="text-action text-xs text-muted hover:text-ink">Next →</button>
        </div>
      </div>
      </div>

      {rescheduleNotices.length ? (
        <div role="status" className="border-b border-brand bg-[color-mix(in_srgb,var(--ui-brand)_8%,transparent)]">
          <div className="flex items-center justify-between gap-5 border-b border-line px-4 py-3">
            <span className="text-xs uppercase tracking-[0.14em] text-brand">Recent calendar changes</span>
            <button type="button" onClick={() => setRescheduleNotices([])} className="text-action text-xs text-muted hover:text-ink">Dismiss all</button>
          </div>
          {rescheduleNotices.map((notice) => (
            <div key={notice.id} className="flex items-start justify-between gap-5 border-b border-line px-4 py-4 text-sm text-brand last:border-b-0">
              <span>{notice.message}</span>
              <button type="button" aria-label="Dismiss this calendar change" onClick={() => setRescheduleNotices((current) => current.filter((item) => item.id !== notice.id))} className="text-action shrink-0 text-xs text-muted hover:text-ink">Dismiss</button>
            </div>
          ))}
        </div>
      ) : null}

      {creatingLesson ? (
        <div role="status" className="flex items-center justify-between gap-5 border-b border-brand bg-[color-mix(in_srgb,var(--ui-brand)_9%,transparent)] px-4 py-3 text-sm">
          <span><strong className="text-brand">Add lesson mode.</strong> Choose an open time on the calendar.</span>
          <button type="button" onClick={() => setCreatingLesson(false)} className="text-action shrink-0 text-muted hover:text-ink">Cancel</button>
        </div>
      ) : rescheduleLesson ? (
        <div role="status" className="flex items-center justify-between gap-5 border-b border-brand bg-[color-mix(in_srgb,var(--ui-brand)_9%,transparent)] px-4 py-3 text-sm">
          <span><strong className="text-brand">Reschedule mode.</strong> Drag {studentNames[rescheduleLesson.student_id] ?? "this lesson"} to a new time.</span>
          <button type="button" onClick={cancelReschedule} className="text-action shrink-0 text-muted hover:text-ink">Cancel</button>
        </div>
      ) : null}

      <div className="planner-grid-frame" data-layout={expandedWeek ? "expanded" : "compact"} data-layout-animating={layoutSwitchAnimating}>
      {view === "month" ? (
        <MonthView
          anchor={anchor}
          activeTeacherIds={activeTeacherIds}
          availability={availability}
          lessons={lessonDetails}
          proposals={proposalDetails}
          studentNames={studentNames}
          onSelectLesson={setSelectedLessonId}
          onOpenDay={(dateKey) => {
            setAnchorKey(dateKey);
            setView("day");
            if (window.matchMedia("(max-width: 639px)").matches && teacherId === "all" && teachers[0]) setTeacherId(teachers[0].id);
          }}
          onCreateDate={lessonCreationOptions ? (dateKey) => setCreationSlot({ dateKey, time: "", teacherId: teacherId !== "all" ? teacherId : "", minutes: 0 }) : undefined}
        />
      ) : (
        <TimelineView
          view={view}
          expandedWeek={expandedWeek}
          anchor={anchor}
          teachers={visibleTeachers}
          availability={availability}
          lessons={lessonDetails}
          proposals={proposalDetails}
          studentNames={studentNames}
          placeDetails={placeDetails}
          onSelectLesson={setSelectedLessonId}
          onOpenProposal={(href) => router.push(href)}
          rescheduleLesson={rescheduleLesson}
          canReschedule={canReschedule}
          candidate={dragCandidate}
          onCandidate={setDragCandidate}
          onBeginReschedule={(lesson) => beginReschedule(lesson, true)}
          onDropProposal={(next) => { setProposal(next); setDragCandidate(null); }}
          dropError={dropError}
          showAvailabilityLabels={showAvailabilityLabels}
          onDropError={setDropError}
          onExitReschedule={cancelReschedule}
          allowOutsideDrop={Boolean(rescheduleAction)}
          canCreateLesson={Boolean(lessonCreationOptions)}
          creationMode={creatingLesson}
          onCreateSlot={(slot) => { setCreatingLesson(false); setCreationSlot(slot); }}
        />
      )}
      </div>
      {selectedLesson ? (
        <LessonSheet
          schoolId={schoolId}
          currentTimeMs={currentTimeMs}
          lesson={selectedLesson}
          teacherName={teachers.find((teacher) => teacher.id === selectedLesson.teacher_id)?.name ?? "Teacher"}
          student={studentDetails[selectedLesson.student_id]}
          productName={productNames[selectedLesson.product_id] ?? "Lesson"}
          instrumentName={selectedLesson.instrument_id ? instrumentNames[selectedLesson.instrument_id] ?? "Instrument not found" : "Not recorded"}
          place={placeDetails[selectedLesson.place_id] ?? { name: "Place not set", details: null }}
          studentRecordBasePath={resolvedStudentRecordBasePath}
          teacherRecordBasePath={resolvedTeacherRecordBasePath}
          canReschedule={canReschedule}
          canCollectPayment={canCollectPayment}
          paidSeparately={paidLessonIds.includes(selectedLesson.id)}
          canMarkReschedule={selectedLesson.can_mark_reschedule}
          onReschedule={() => beginReschedule(selectedLesson)}
          onPermissionChange={async (allowed, reason) => {
            const result = await setLessonReschedulePermission(schoolId, selectedLesson.id, allowed, reason);
            if (result.ok) router.refresh();
            return result;
          }}
          onSchoolCancellation={reportSchoolCancellation.bind(null, schoolId, selectedLesson.id)}
          onClose={() => {
            setSelectedLessonId(null);
            if (new URL(window.location.href).searchParams.has("lesson")) router.replace(`/schools/${schoolId}#school-calendar`, { scroll: false });
          }}
        />
      ) : null}
      {rescheduleLesson && proposal ? (
        <RescheduleConfirmation
          lesson={{ teacherId: rescheduleLesson.teacher_id, placeId: rescheduleLesson.place_id, billingServiceDate: rescheduleLesson.billing_service_date, start: rescheduleLesson.start, end: rescheduleLesson.end }}
          proposal={proposal}
          teacherName={teachers.find((teacher) => teacher.id === proposal.teacherId)?.name ?? "Teacher"}
          placeName={placeDetails[proposedPlaceId || rescheduleLesson.place_id]?.name ?? "Place not set"}
          reason={rescheduleReason}
          onReason={setRescheduleReason}
          allowOutsideAvailability={allowOutsideAvailability}
          mode={rescheduleMode}
          action={submitReschedule}
          onClose={cancelReschedule}
          onSuccess={() => {
            const reason = rescheduleReasonLabel(...rescheduleReason.split("::", 2) as [string, string]);
            const oldDate = formatCalendarDate(rescheduleLesson.start.dateKey);
            const newDate = formatCalendarDate(proposal.dateKey);
            const subject = `${studentNames[rescheduleLesson.student_id] ?? "Student"} ${productNames[rescheduleLesson.product_id] ?? "lesson"}`;
            const message = rescheduleMode === "propose"
              ? `Proposed moving ${subject} from ${oldDate} at ${clock(rescheduleLesson.start.minutes)} to ${newDate} at ${clock(proposal.minutes)} due to ${reason}. The original time remains until an owner approves it.`
              : `${subject} rescheduled from ${oldDate} at ${clock(rescheduleLesson.start.minutes)} to ${newDate} at ${clock(proposal.minutes)} due to ${reason}.`;
            cancelReschedule();
            setRescheduleNotices((current) => [{ id: `${rescheduleLesson.id}-${Date.now()}`, message }, ...current]);
            router.refresh();
          }}
        />
      ) : null}
      {creationSlot && lessonCreationOptions ? <LessonCreationDialog schoolId={schoolId} slot={creationSlot} options={lessonCreationOptions} lockTeacher={soloTeaching || (!showTeacherFilter && teachers.length === 1)} timeZone={timezone} onClose={() => setCreationSlot(null)} /> : null}
    </section>
    </>
  );
}

function evaluateProposal(
  dateKey: string,
  teacherId: string,
  minutes: number,
  lesson: LessonWithParts,
  availability: Availability[],
  lessons: LessonWithParts[],
): RescheduleProposal {
  const duration = lesson.end.minutes - lesson.start.minutes;
  const end = minutes + duration;
  const date = fromKey(dateKey);
  const insideAvailability = availability.some((rule) =>
    rule.teacher_id === teacherId
    && rule.weekday === date.getDay()
    && rule.effective_from <= dateKey
    && (!rule.effective_until || rule.effective_until >= dateKey)
    && timeMinutes(rule.start_time) <= minutes
    && timeMinutes(rule.end_time) >= end);
  const overlaps = (candidate: LessonWithParts) => candidate.id !== lesson.id
    && lessonEventDescriptor(candidate.status).occupiesCalendar
    && candidate.start.dateKey === dateKey
    && candidate.start.minutes < end
    && candidate.end.minutes > minutes;
  const teacherConflict = lessons.some((candidate) => candidate.teacher_id === teacherId && overlaps(candidate));
  const studentConflict = lessons.some((candidate) => candidate.student_id === lesson.student_id && overlaps(candidate));
  const issue = teacherConflict
    ? "That teacher already has a lesson at this time."
    : studentConflict
      ? "The student already has a lesson at this time."
      : !insideAvailability
        ? "Outside this teacher’s availability."
        : null;
  return { dateKey, teacherId, minutes, valid: issue === null, issue };
}

function TimelineView({
  view,
  expandedWeek,
  anchor,
  teachers,
  availability,
  lessons,
  proposals,
  studentNames,
  placeDetails,
  onSelectLesson,
  onOpenProposal,
  rescheduleLesson,
  canReschedule,
  candidate,
  onCandidate,
  onBeginReschedule,
  onDropProposal,
  dropError,
  onDropError,
  onExitReschedule,
  showAvailabilityLabels,
  canCreateLesson,
  creationMode,
  onCreateSlot,
  allowOutsideDrop,
}: {
  view: "day" | "week";
  expandedWeek: boolean;
  anchor: Date;
  teachers: Teacher[];
  availability: Availability[];
  lessons: LessonWithParts[];
  proposals: Array<CalendarProposal & { start: ReturnType<typeof zonedParts>; end: ReturnType<typeof zonedParts> }>;
  studentNames: Record<string, string>;
  placeDetails: Record<string, { name: string; details: string | null }>;
  onSelectLesson: (lessonId: string) => void;
  onOpenProposal: (href: string) => void;
  rescheduleLesson: LessonWithParts | null;
  canReschedule: boolean;
  candidate: RescheduleProposal | null;
  onCandidate: (proposal: RescheduleProposal | null) => void;
  onBeginReschedule: (lesson: LessonWithParts) => void;
  onDropProposal: (proposal: RescheduleProposal) => void;
  dropError: string | null;
  onDropError: (message: string | null) => void;
  onExitReschedule: () => void;
  showAvailabilityLabels: boolean;
  canCreateLesson: boolean;
  creationMode: boolean;
  onCreateSlot: (slot: CreationSlot) => void;
  allowOutsideDrop: boolean;
}) {
  const [dragging, setDragging] = useState(false);
  const [hoverSlot, setHoverSlot] = useState<CreationSlot | null>(null);
  const [expandedTrack, setExpandedTrack] = useState<{ dateKey: string; teacherId: string } | null>(null);
  const [pinnedTrack, setPinnedTrack] = useState<{ dateKey: string; teacherId: string } | null>(null);
  const scrollFrame = useRef<HTMLDivElement | null>(null);
  const pointerStart = useRef<{ x: number; y: number; offset: number } | null>(null);
  const pendingLesson = useRef<LessonWithParts | null>(null);
  const dragStarted = useRef(false);
  const suppressClick = useRef(false);
  const latestCandidate = useRef<RescheduleProposal | null>(null);
  const dates = view === "day" ? [anchor] : weekDates(anchor);
  const columns = view === "day"
    ? teachers.map((teacher) => ({ date: anchor, teachers: [teacher], label: teacher.name }))
    : expandedWeek
      ? dates.flatMap((date) => teachers.map((teacher) => ({
          date,
          teachers: [teacher],
          label: teacher.name,
        })))
      : dates.map((date) => ({ date, teachers, label: new Intl.DateTimeFormat("en-US", { weekday: "short", day: "numeric" }).format(date) }));
  const hourCount = (timelineEnd - timelineStart) / 60;
  const minimumColumnWidth = expandedWeek ? (teachers.length === 1 ? 280 : 190) : view === "week" ? Math.max(150, teachers.length * 14 + 100) : 150;

  function creationSlotFromPointer(event: { currentTarget: HTMLDivElement; clientX: number; clientY: number }, dateKey: string, columnTeachers: Teacher[]) {
    const rect = event.currentTarget.getBoundingClientRect();
    const teacherElement = document.elementsFromPoint(event.clientX,event.clientY).find((element): element is HTMLElement => element instanceof HTMLElement && Boolean(element.dataset.teacherId));
    const teacherId = teacherElement?.dataset.teacherId && columnTeachers.some((teacher) => teacher.id === teacherElement.dataset.teacherId)
      ? teacherElement.dataset.teacherId
      : columnTeachers.length === 1 ? columnTeachers[0].id : "";
    const rawMinutes = timelineStart + event.clientY - rect.top;
    const minutes = Math.max(timelineStart, Math.min(timelineEnd - 30, Math.round(rawMinutes / 5) * 5));
    return { dateKey, teacherId, minutes, time: `${String(Math.floor(minutes / 60)).padStart(2,"0")}:${String(minutes % 60).padStart(2,"0")}`, pointerX: Math.max(8, Math.min(rect.width - 8, event.clientX - rect.left)) };
  }

  function candidateFromPointer(clientX: number, clientY: number, movingLesson: LessonWithParts) {
    const column = document.elementsFromPoint(clientX, clientY)
      .find((element): element is HTMLElement => element instanceof HTMLElement && Boolean(element.dataset.plannerDate));
    if (!column?.dataset.plannerDate) return null;
    const columnTeacherId = column.dataset.plannerTeacher;
    const columnTeachers = columnTeacherId
      ? teachers.filter((teacher) => teacher.id === columnTeacherId)
      : columns.find(({ date }) => key(date) === column.dataset.plannerDate)?.teachers ?? [];
    if (!columnTeachers.length) return null;
    const rect = column.getBoundingClientRect();
    const teacher = columnTeachers.find((candidate) => candidate.id === movingLesson.teacher_id) ?? columnTeachers[0];
    const offset = pointerStart.current?.offset ?? 0;
    const rawMinutes = timelineStart + clientY - rect.top - offset;
    const duration = movingLesson.end.minutes - movingLesson.start.minutes;
    const minutes = Math.max(timelineStart, Math.min(timelineEnd - duration, Math.round(rawMinutes / 5) * 5));
    return evaluateProposal(column.dataset.plannerDate, teacher.id, minutes, movingLesson, availability, lessons);
  }

  function beginPointerDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    event.stopPropagation();
    const lesson = lessons.find((candidate) => candidate.id === event.currentTarget.dataset.lessonId);
    if (!lesson || (rescheduleLesson && lesson.id !== rescheduleLesson.id)) return;
    if (!rescheduleLesson && (!canReschedule || !lesson.can_reschedule)) return;
    const handle = event.target instanceof Element && Boolean(event.target.closest("[data-reschedule-handle]"));
    if (event.pointerType === "touch" && !rescheduleLesson && !handle) return;
    const rect = event.currentTarget.getBoundingClientRect();
    pointerStart.current = { x: event.clientX, y: event.clientY, offset: event.clientY - rect.top };
    pendingLesson.current = lesson;
    dragStarted.current = false;
    latestCandidate.current = null;
    onDropError(null);
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function movePointerDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    event.stopPropagation();
    const movingLesson = rescheduleLesson ?? pendingLesson.current;
    if (!pointerStart.current || !movingLesson) return;
    if (Math.hypot(event.clientX - pointerStart.current.x, event.clientY - pointerStart.current.y) < 4) return;
    if (!dragStarted.current) {
      dragStarted.current = true;
      suppressClick.current = true;
      setDragging(true);
      if (!rescheduleLesson) onBeginReschedule(movingLesson);
    }
    const next = candidateFromPointer(event.clientX, event.clientY, movingLesson);
    const frame = scrollFrame.current;
    if (frame) {
      const rect = frame.getBoundingClientRect();
      if (event.clientX < rect.left + 48) frame.scrollLeft -= 14;
      if (event.clientX > rect.right - 48) frame.scrollLeft += 14;
    }
    if (event.clientY < 56) window.scrollBy({ top: -14 });
    if (event.clientY > window.innerHeight - 56) window.scrollBy({ top: 14 });
    latestCandidate.current = next;
    onCandidate(next);
  }

  function endPointerDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    event.stopPropagation();
    if (!pointerStart.current) return;
    const dropped = latestCandidate.current;
    const didDrag = dragStarted.current;
    pointerStart.current = null;
    pendingLesson.current = null;
    dragStarted.current = false;
    latestCandidate.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (!didDrag) return;
    if (dropped?.valid || (allowOutsideDrop && dropped?.issue === "Outside this teacher’s availability.")) onDropProposal(dropped);
    else {
      onCandidate(null);
      onExitReschedule();
      onDropError(dropped?.issue ?? "Drop the lesson inside a calendar day.");
    }
  }

  function cancelPointerDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    event.stopPropagation();
    const wasDragging = dragStarted.current;
    pointerStart.current = null;
    pendingLesson.current = null;
    dragStarted.current = false;
    latestCandidate.current = null;
    setDragging(false);
    onCandidate(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (wasDragging) {
      onExitReschedule();
      onDropError("The drag was cancelled. Nothing changed.");
    }
  }

  return (
    <div ref={scrollFrame} className="planner-scroll overflow-x-auto">
      {dropError ? <div role="alert" className="sticky left-0 z-40 border-b border-danger px-4 py-3 text-sm text-danger">Move blocked: {dropError}</div> : null}
      <div style={{ minWidth: `${Math.max(view === "day" && columns.length === 1 ? 360 : 760, columns.length * minimumColumnWidth)}px` }}>
        {expandedWeek ? (
          <div className="border-b border-line">
            <div className="grid" style={{ gridTemplateColumns: `4.5rem repeat(${columns.length}, minmax(0, 1fr))` }}>
              <div />
              {dates.map((date) => (
                <div key={key(date)} className="px-3 pb-1 pt-3 text-sm font-medium" style={{ gridColumn: `span ${teachers.length}` }}>
                  {new Intl.DateTimeFormat("en-US", { weekday: "short", day: "numeric" }).format(date)}
                </div>
              ))}
            </div>
            <div className="grid" style={{ gridTemplateColumns: `4.5rem repeat(${columns.length}, minmax(0, 1fr))` }}>
              <div />
              {columns.map((column) => <div key={`${key(column.date)}-${column.label}`} className="px-3 pb-3 pt-1 text-xs text-muted">{column.label}</div>)}
            </div>
          </div>
        ) : (
          <div className="grid border-b border-line" style={{ gridTemplateColumns: `4.5rem repeat(${columns.length}, minmax(0, 1fr))` }}>
            <div />
            {columns.map((column) => <div key={`${key(column.date)}-${column.label}`} className="px-3 py-3 text-sm">{column.label}</div>)}
          </div>
        )}
        <div className="grid" style={{ gridTemplateColumns: `4.5rem repeat(${columns.length}, minmax(0, 1fr))` }}>
          <div className="relative" style={{ height: `${hourCount * 60}px` }}>
            {Array.from({ length: hourCount }, (_, index) => (
              <span key={index} className="absolute right-3 text-[10px] text-muted" style={{ top: `${index === 0 ? 6 : index * 60 - 6}px` }}>{clock(timelineStart + index * 60)}</span>
            ))}
          </div>
          {columns.map((column, columnIndex) => {
            const dateKey = key(column.date);
            const teacherCount = column.teachers.length;
            const activeTrack = expandedWeek || creationMode || rescheduleLesson
              ? null
              : pinnedTrack?.dateKey === dateKey
                ? pinnedTrack
                : expandedTrack?.dateKey === dateKey
                  ? expandedTrack
                  : null;
            const activeTeacherIndex = activeTrack?.dateKey === dateKey
              ? column.teachers.findIndex((teacher) => teacher.id === activeTrack.teacherId)
              : -1;
            return (
              <div
                key={`${dateKey}-${column.label}`}
                className="planner-column-boundary planner-timeline relative border-l border-line"
                data-expanded-week={expandedWeek}
                data-day-start={expandedWeek && columnIndex % teachers.length === 0}
                data-planner-date={dateKey}
                data-planner-teacher={column.teachers.length === 1 ? column.teachers[0].id : undefined}
                data-creation-mode={creationMode}
                data-reschedule-mode={Boolean(rescheduleLesson)}
                style={{ height: `${hourCount * 60}px` }}
                onPointerMove={(event) => {
                  if (!expandedWeek && !creationMode && !rescheduleLesson && !dragging) {
                    const teacherElement = document.elementsFromPoint(event.clientX, event.clientY)
                      .find((element): element is HTMLElement => element instanceof HTMLElement && Boolean(element.dataset.teacherId));
                    if (teacherElement?.dataset.teacherId && column.teachers.some((teacher) => teacher.id === teacherElement.dataset.teacherId)) {
                      setExpandedTrack({ dateKey, teacherId: teacherElement.dataset.teacherId });
                    }
                  }
                  if (!canCreateLesson || !column.teachers.length || rescheduleLesson || dragging || event.pointerType === "touch") return;
                  if (event.target instanceof Element && event.target.closest(".lesson-block,.proposal-block")) { setHoverSlot(null); return; }
                  setHoverSlot(creationSlotFromPointer(event, dateKey, column.teachers));
                }}
                onPointerLeave={(event) => {
                  if (event.pointerType === "touch") return;
                  setHoverSlot(null);
                  if (!expandedWeek && !creationMode && !rescheduleLesson && !dragging) setExpandedTrack(null);
                }}
                onClick={(event) => {
                  if (!canCreateLesson || !column.teachers.length || rescheduleLesson || event.detail === 0) return;
                  if (event.target instanceof Element && event.target.closest(".lesson-block,.proposal-block")) return;
                  onCreateSlot(creationSlotFromPointer(event, dateKey, column.teachers));
                  setHoverSlot(null);
                }}
              >
                {hoverSlot?.dateKey === dateKey && (!hoverSlot.teacherId || column.teachers.some((teacher) => teacher.id === hoverSlot.teacherId)) ? <div aria-hidden="true" className="pointer-events-none absolute z-30 -translate-y-1/2 rounded-control bg-surface/80 px-2 py-1 text-[10px] font-normal text-muted ring-1 ring-line/50" style={{ top: `${hoverSlot.minutes - timelineStart}px`, left: `${hoverSlot.pointerX ?? 8}px` }}>{clock(hoverSlot.minutes)}</div> : null}
                {column.teachers.flatMap((teacher, teacherIndex) => availability
                  .filter((rule) => rule.teacher_id === teacher.id && rule.weekday === column.date.getDay() && rule.effective_from <= dateKey && (!rule.effective_until || rule.effective_until >= dateKey))
                  .map((rule) => {
                    const start = timeMinutes(rule.start_time);
                    const end = timeMinutes(rule.end_time);
                    return (
                      <button
                        key={rule.id}
                        type="button"
                        className="availability-block"
                        data-teacher-id={teacher.id}
                        data-active={activeTeacherIndex === teacherIndex}
                        aria-pressed={pinnedTrack?.dateKey === dateKey && pinnedTrack.teacherId === teacher.id}
                        title={`${teacher.name} available ${clock(start)}–${clock(end)}. Click to ${pinnedTrack?.dateKey === dateKey && pinnedTrack.teacherId === teacher.id ? "unpin" : "pin"} this teacher.`}
                        style={availabilityTrackStyle(start, end, teacherIndex, teacherCount, activeTeacherIndex)}
                        onPointerEnter={(event) => {
                          if (event.pointerType !== "touch" && !expandedWeek && !creationMode && !rescheduleLesson) setExpandedTrack({ dateKey, teacherId: teacher.id });
                        }}
                        onFocus={() => { if (!expandedWeek && !creationMode && !rescheduleLesson) setExpandedTrack({ dateKey, teacherId: teacher.id }); }}
                        onClick={(event) => {
                          if (canCreateLesson && !rescheduleLesson) return;
                          event.stopPropagation();
                          if (expandedWeek) return;
                          setPinnedTrack((current) => current?.dateKey === dateKey && current.teacherId === teacher.id ? null : { dateKey, teacherId: teacher.id });
                        }}
                      >
                        {showAvailabilityLabels && !expandedWeek ? <><span aria-hidden="true" className="availability-label availability-label-vertical">{teacher.name}</span><span aria-hidden="true" className="availability-label availability-label-expanded">{teacher.name}{pinnedTrack?.dateKey === dateKey && pinnedTrack.teacherId === teacher.id ? " · pinned" : ""}</span></> : null}
                        <span className="sr-only">{teacher.name} available {clock(start)} to {clock(end)}</span>
                      </button>
                    );
                  }))}
                {lessons
                  .filter((lesson) => lessonEventDescriptor(lesson.status).occupiesCalendar && lesson.start.dateKey === dateKey && column.teachers.some((teacher) => teacher.id === lesson.teacher_id))
                  .map((lesson) => {
                    const teacherIndex = Math.max(0, column.teachers.findIndex((teacher) => teacher.id === lesson.teacher_id));
                    const teacher = column.teachers[teacherIndex];
                    const compactLesson = rescheduleLesson?.id !== lesson.id && teacherCount > 1 && activeTeacherIndex !== teacherIndex;
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        className="lesson-block quick-view-trigger text-left text-xs"
                        data-lesson-id={lesson.id}
                        data-teacher-id={lesson.teacher_id}
                        data-can-reschedule={canReschedule && lesson.can_reschedule}
                        data-reschedule-origin={rescheduleLesson?.id === lesson.id}
                        data-dragging={dragging && rescheduleLesson?.id === lesson.id}
                        data-active={activeTeacherIndex === teacherIndex}
                        data-compact={compactLesson}
                        style={rescheduleLesson?.id === lesson.id ? lessonTrackStyle(lesson.start.minutes, lesson.end.minutes, 0, 1, -1) : lessonTrackStyle(lesson.start.minutes, lesson.end.minutes, teacherIndex, teacherCount, activeTeacherIndex)}
                        aria-label={`${studentNames[lesson.student_id]} with ${teacher?.name}, ${clock(lesson.start.minutes)}, ${placeDetails[lesson.place_id]?.name ?? "place not set"}. ${rescheduleLesson?.id === lesson.id ? "Drag to propose another time." : "Open lesson details."}`}
                        onPointerEnter={(event) => {
                          if (event.pointerType !== "touch" && !expandedWeek && !creationMode && !rescheduleLesson) setExpandedTrack({ dateKey, teacherId: lesson.teacher_id });
                        }}
                        onFocus={() => { if (!expandedWeek && !creationMode && !rescheduleLesson) setExpandedTrack({ dateKey, teacherId: lesson.teacher_id }); }}
                        onPointerDown={beginPointerDrag}
                        onPointerMove={movePointerDrag}
                        onPointerUp={endPointerDrag}
                        onPointerCancel={cancelPointerDrag}
                        onLostPointerCapture={() => {
                          if (!pointerStart.current) return;
                          const wasDragging = dragStarted.current;
                          pointerStart.current = null;
                          pendingLesson.current = null;
                          dragStarted.current = false;
                          latestCandidate.current = null;
                          setDragging(false);
                          onCandidate(null);
                          if (wasDragging) {
                            onExitReschedule();
                            onDropError("The drag ended before a destination was confirmed. Nothing changed.");
                          }
                        }}
                        onClick={(event) => {
                          event.stopPropagation();
                          if (suppressClick.current) {
                            suppressClick.current = false;
                            return;
                          }
                          if (event.target instanceof Element && event.target.closest("[data-reschedule-handle]") && canReschedule && lesson.can_reschedule) {
                            onBeginReschedule(lesson);
                            return;
                          }
                          if (!rescheduleLesson) onSelectLesson(lesson.id);
                        }}
                      >
                        <span
                          className="lesson-reschedule-icon"
                          data-reschedule-handle
                          data-allowed={lesson.can_reschedule}
                          data-tooltip={lesson.can_reschedule ? "This lesson can be rescheduled." : "This lesson cannot be rescheduled."}
                          role="img"
                          aria-label={lesson.can_reschedule ? "This lesson can be rescheduled" : "This lesson cannot be rescheduled"}
                        >
                          <MdHistory aria-hidden="true" />
                        </span>
                        <span className="lesson-block-content">
                          <span className="lesson-student-name">{studentNames[lesson.student_id]}</span>
                          {expandedWeek ? <span className="lesson-block-time">{clock(lesson.start.minutes)}–{clock(lesson.end.minutes)}</span> : null}
                        </span>
                        <span aria-hidden="true" className="lesson-student-initials">{studentInitials(studentNames[lesson.student_id] ?? "Student")}</span>
                        <QuickView>
                          <span className="block text-sm font-medium">
                            {clock(lesson.start.minutes)}–{clock(lesson.end.minutes)} · {lesson.end.minutes - lesson.start.minutes} min
                          </span>
                          <span className="mt-1 block text-xs opacity-65">{placeDetails[lesson.place_id]?.name ?? "Place not set"}</span>
                        </QuickView>
                      </button>
                    );
                  })}
                {proposals
                  .filter((item) => item.start.dateKey === dateKey && column.teachers.some((teacher) => teacher.id === item.teacher_id))
                  .map((item) => {
                    const teacherIndex = Math.max(0, column.teachers.findIndex((teacher) => teacher.id === item.teacher_id));
                    return <button key={item.id} type="button" className="proposal-block text-left" data-teacher-id={item.teacher_id} style={lessonTrackStyle(item.start.minutes, item.end.minutes, teacherIndex, teacherCount, activeTeacherIndex)} onPointerEnter={(event) => { if (event.pointerType !== "touch" && !creationMode && !rescheduleLesson) setExpandedTrack({ dateKey, teacherId: item.teacher_id }); }} onFocus={() => { if (!creationMode && !rescheduleLesson) setExpandedTrack({ dateKey, teacherId: item.teacher_id }); }} onClick={(event) => { event.stopPropagation(); onOpenProposal(item.href); }} aria-label={`Pending proposal for ${studentNames[item.student_id] ?? "student"} at ${clock(item.start.minutes)}`}>
                      <span className="proposal-label">Pending</span>
                      <span className="proposal-student">{studentNames[item.student_id] ?? "Student"}</span>
                      <QuickView><span className="block text-sm font-medium">Proposed · {clock(item.start.minutes)}–{clock(item.end.minutes)}</span><span className="mt-1 block text-xs opacity-65">{item.status === "pending_teacher" ? "Waiting for teacher" : "Waiting for owner"}{item.schedule_type === "weekly" ? " · Weekly" : ""}</span></QuickView>
                    </button>;
                  })}
                {candidate && rescheduleLesson && candidate.dateKey === dateKey && column.teachers.some((teacher) => teacher.id === candidate.teacherId) ? (() => {
                  const destinationTime = `${clock(candidate.minutes)}–${clock(candidate.minutes + rescheduleLesson.end.minutes - rescheduleLesson.start.minutes)}`;
                  return <div className="lesson-drop-ghost" data-valid={candidate.valid} style={lessonTrackStyle(candidate.minutes, candidate.minutes + rescheduleLesson.end.minutes - rescheduleLesson.start.minutes, 0, 1, -1)}><strong>{destinationTime}</strong><span>{studentNames[rescheduleLesson.student_id]}</span><small>{candidate.issue ?? "Valid time · release to review"}</small></div>;
                })() : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function trackStyle(start: number, end: number, track: number, tracks: number, lesson = false): CSSProperties {
  const clippedStart = Math.max(start, timelineStart);
  const clippedEnd = Math.min(end, timelineEnd);
  const gap = tracks > 1 ? 3 : 6;
  return {
    top: `${clippedStart - timelineStart}px`,
    height: `${Math.max(lesson ? 28 : 1, clippedEnd - clippedStart)}px`,
    left: `calc(${(track / tracks) * 100}% + ${gap}px)`,
    width: `calc(${100 / tracks}% - ${gap * 2}px)`,
  };
}

function availabilityTrackStyle(
  start: number,
  end: number,
  track: number,
  tracks: number,
  activeTrack: number,
): CSSProperties {
  const base = trackStyle(start, end, track, tracks);
  if (activeTrack < 0) return base;

  if (track === activeTrack) {
    return {
      ...base,
      "--active-left": "6px",
      "--active-width": "calc(100% - 12px)",
    } as CSSProperties;
  }

  return base;
}

function lessonTrackStyle(
  start: number,
  end: number,
  track: number,
  tracks: number,
  activeTrack: number,
): CSSProperties {
  const base = trackStyle(start, end, track, tracks, true);
  if (activeTrack < 0) return base;
  if (track !== activeTrack) return base;
  return {
    ...base,
    "--active-lesson-left": "10px",
    "--active-lesson-width": "calc(100% - 20px)",
  } as CSSProperties;
}

function MonthView({
  anchor,
  activeTeacherIds,
  availability,
  lessons,
  proposals,
  studentNames,
  onSelectLesson,
  onOpenDay,
  onCreateDate,
}: {
  anchor: Date;
  activeTeacherIds: Set<string>;
  availability: Availability[];
  lessons: Array<Lesson & { start: ReturnType<typeof zonedParts>; end: ReturnType<typeof zonedParts> }>;
  proposals: Array<CalendarProposal & { start: ReturnType<typeof zonedParts>; end: ReturnType<typeof zonedParts> }>;
  studentNames: Record<string, string>;
  onSelectLesson: (lessonId: string) => void;
  onOpenDay: (dateKey: string) => void;
  onCreateDate?: (dateKey: string) => void;
}) {
  const dates = monthDates(anchor);
  return (
    <div>
      <div className="month-weekdays grid grid-cols-7 border-b border-line">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <div key={day} className="px-3 py-2 text-xs text-muted"><span className="month-weekday-long">{day}</span><span className="month-weekday-short" aria-hidden="true">{day[0]}</span></div>)}
      </div>
      <div className="grid grid-cols-7">
        {dates.map((date) => {
          const dateKey = key(date);
          const dayLessons = lessons.filter((lesson) => lessonEventDescriptor(lesson.status).occupiesCalendar && lesson.start.dateKey === dateKey && activeTeacherIds.has(lesson.teacher_id));
          const dayProposals = proposals.filter((item) => item.start.dateKey === dateKey && activeTeacherIds.has(item.teacher_id));
          const dayRules = availability.filter((rule) => activeTeacherIds.has(rule.teacher_id) && rule.weekday === date.getDay() && rule.effective_from <= dateKey && (!rule.effective_until || rule.effective_until >= dateKey));
          const availableMinutes = dayRules.reduce((total, rule) => total + timeMinutes(rule.end_time) - timeMinutes(rule.start_time), 0);
          const bookedMinutes = dayLessons.reduce((total, lesson) => total + lesson.end.minutes - lesson.start.minutes, 0);
          const occupancy = availableMinutes ? Math.min(100, Math.round((bookedMinutes / availableMinutes) * 100)) : 0;
          const inMonth = date.getMonth() === anchor.getMonth();
          return (
            <div key={dateKey} className={`month-day relative min-h-36 border-b border-l border-line p-3 first:border-l-0 ${inMonth ? "" : "opacity-30"}`}>
              {onCreateDate ? <button type="button" onClick={() => onCreateDate(dateKey)} aria-label={`Add a lesson on ${dateKey}`} className="absolute inset-0 z-0 transition hover:bg-brand/5" /> : null}
              <div className="relative z-[1] pointer-events-none">
              <div className="flex items-baseline justify-between">
                <button type="button" onClick={() => onOpenDay(dateKey)} className="month-date pointer-events-auto text-sm" aria-label={`Open ${dateKey} day view, ${dayLessons.length} lessons`}>{date.getDate()}</button>
                {availableMinutes ? <span className="month-open text-[10px] text-muted">{Math.round(availableMinutes / 60)}h open</span> : null}
              </div>
              <div className="month-lesson-list mt-5 space-y-1">
                {dayLessons.slice(0, 2).map((lesson) => (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => onSelectLesson(lesson.id)}
                    className="pointer-events-auto block w-full truncate text-left text-[11px] text-muted hover:text-brand-hover"
                  >
                    {clock(lesson.start.minutes)} · {studentNames[lesson.student_id]}
                  </button>
                ))}
                {dayLessons.length > 2 ? <p className="text-[10px] text-brand">+{dayLessons.length - 2} more</p> : null}
                {dayProposals.length ? <button type="button" onClick={() => onOpenDay(dateKey)} className="pointer-events-auto block text-left text-[10px] font-medium text-brand">{dayProposals.length} pending {dayProposals.length === 1 ? "proposal" : "proposals"}</button> : null}
              </div>
              <button type="button" onClick={() => onOpenDay(dateKey)} className="month-touch-count pointer-events-auto mt-3 w-full text-left text-[10px] text-brand">{dayLessons.length} {dayLessons.length === 1 ? "lesson" : "lessons"}</button>
              {availableMinutes ? (
                <div className="month-capacity mt-5">
                  <div className="occupancy-line" style={{ "--occupancy": `${occupancy}%` } as CSSProperties} />
                  <p className="mt-2 text-[10px] text-muted">{dayLessons.length} booked · {occupancy}%</p>
                </div>
              ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LessonSheet({
  schoolId,
  currentTimeMs,
  lesson,
  teacherName,
  student,
  productName,
  instrumentName,
  place,
  studentRecordBasePath,
  teacherRecordBasePath,
  canReschedule,
  canCollectPayment,
  paidSeparately,
  canMarkReschedule,
  onReschedule,
  onPermissionChange,
  onSchoolCancellation,
  onClose,
}: {
  schoolId: string;
  currentTimeMs: number;
  lesson: Lesson & { start: ReturnType<typeof zonedParts>; end: ReturnType<typeof zonedParts> };
  teacherName: string;
  student: StudentDetail | undefined;
  productName: string;
  instrumentName: string;
  place: { name: string; details: string | null };
  studentRecordBasePath: string;
  teacherRecordBasePath: string | null;
  canReschedule: boolean;
  canCollectPayment: boolean;
  paidSeparately: boolean;
  canMarkReschedule: boolean;
  onReschedule: () => void;
  onPermissionChange: (allowed: boolean, reason: string) => Promise<{ ok: boolean; message: string }>;
  onSchoolCancellation: (note: string) => Promise<{ ok: boolean; message: string }>;
  onClose: () => void;
}) {
  const duration = lesson.end.minutes - lesson.start.minutes;
  return (
      <LessonDrawerShell titleId="lesson-sheet-title" eyebrow={lessonEventDescriptor(lesson.status).label} title={<Link href={`${studentRecordBasePath}/${lesson.student_id}`} className="hover:text-brand">{student?.name ?? "Student"}</Link>} onClose={onClose} width="wide">
        <section className="rounded-card bg-surface-raised p-5 shadow-[var(--ui-shadow-soft)]">
        <dl className="grid gap-1">
          <Detail label="Date" value={new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(fromKey(lesson.start.dateKey))} />
          <Detail label="Time" value={`${clock(lesson.start.minutes)}–${clock(lesson.end.minutes)} · ${duration} minutes`} />
          <div className="grid grid-cols-[6rem_1fr] gap-5 rounded-control px-3 py-3 text-sm odd:bg-canvas/55"><dt className="text-muted">Teacher</dt><dd>{teacherRecordBasePath ? <Link href={`${teacherRecordBasePath}/${lesson.teacher_id}`} className="hover:text-brand">{teacherName}</Link> : teacherName}</dd></div>
          <Detail label="Instrument" value={instrumentName} />
          <Detail label="Place" value={place.details ? `${place.name} · ${place.details}` : place.name} />
          <Detail label="Lesson" value={productName} />
          {lesson.notes ? <Detail label="Internal notes" value={lesson.notes} /> : null}
          {lesson.reschedule_reason_code ? <Detail label="Last moved" value={rescheduleReasonLabel(lesson.reschedule_reason_code, lesson.reschedule_reason_detail)} /> : null}
        </dl>
        {canReschedule && lesson.can_reschedule ? <button type="button" onClick={onReschedule} className="mt-4 inline-flex rounded-control bg-brand/10 px-4 py-2.5 text-sm font-medium text-brand transition hover:bg-brand hover:text-canvas">Reschedule this lesson →</button> : null}
        </section>

        <div className="mt-4 grid gap-4">
        {canCollectPayment ? <section className="rounded-card bg-surface-raised p-5"><h3 className="font-display text-2xl font-normal">Payment</h3>{paidSeparately ? <><p className="mt-3 text-sm text-brand">Paid separately</p><p className="mt-2 text-xs leading-5 text-muted">This lesson will remain on the family statement with $0 newly due.</p></> : <><p className="mt-3 text-xs leading-5 text-muted">Create a secure QR code for the payer to scan on their own phone.</p><Link href={`/schools/${schoolId}/lessons/${lesson.id}/payment`} className="mt-4 inline-flex rounded-control bg-brand px-4 py-2.5 text-sm text-canvas hover:bg-brand-hover">Collect payment now</Link></>}</section> : null}

        <ReschedulePermission
          allowed={lesson.reschedule_allowed}
          blockedReason={lesson.reschedule_blocked_reason}
          canManage={canMarkReschedule}
          onChange={onPermissionChange}
        />

        {canMarkReschedule && lesson.status === "scheduled" && new Date(lesson.ends_at).getTime() <= currentTimeMs ? <section className="rounded-card bg-surface-raised p-5"><LessonOutcomeForm action={(outcome, staffNotes, familyNotes) => recordTeacherLessonOutcome(schoolId, lesson.id, outcome, staffNotes, familyNotes)} /></section> : null}

        {canReschedule && lesson.status === "scheduled" ? (
          <section className="rounded-card bg-surface-raised p-5">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">Optional action</p>
            <h3 className="mt-2 font-display text-2xl font-normal">Can the school no longer provide this lesson?</h3>
            <p className="mt-3 text-xs leading-5 text-muted">The lesson is still scheduled. Use this only when the school needs to initiate a cancellation.</p>
            <LessonChangeReport
              action={onSchoolCancellation}
              buttonLabel="Start a school cancellation report"
              title="Report a school cancellation"
              description="This records the school-origin scenario for review. The lesson and all financial treatment remain unchanged until the remedy is confirmed."
              fieldLabel="Why can’t the school provide this lesson?"
            />
          </section>
        ) : null}

        <section className="rounded-card bg-surface-raised p-5">
          <h3 className="font-display text-2xl font-normal">People</h3>
          <div className="mt-5 rounded-control bg-canvas/60 p-4"><p className="text-xs uppercase tracking-[0.12em] text-muted">Student</p><p className="mt-2 text-sm"><Link href={`${studentRecordBasePath}/${lesson.student_id}`} className="hover:text-brand">{student?.name}</Link></p>{student?.email ? <p className="mt-1 text-sm text-muted">{student.email}</p> : null}{student?.phone ? <p className="mt-1 text-sm text-muted">{student.phone}</p> : null}</div>
          <div className="mt-3 rounded-control bg-canvas/60 p-4">
          <h3 className="font-display text-2xl font-normal">Parent or guardian</h3>
          {student?.contacts.length ? student.contacts.map((contact) => (
            <div key={`${contact.name}-${contact.relationship}`} className="mt-5">
              <p className="text-sm">{contact.name}</p>
              <p className="mt-1 text-xs capitalize text-muted">
                {contact.relationship}{contact.isPrimary ? " · primary" : ""}{contact.isBillingContact ? " · billing contact" : ""}
              </p>
              {contact.email ? <p className="mt-2 text-sm text-muted">{contact.email}</p> : null}
              {contact.phone ? <p className="mt-1 text-sm text-muted">{contact.phone}</p> : null}
            </div>
          )) : <p className="mt-4 text-sm text-muted">No parent or guardian attached.</p>}
          </div>
          <div className="mt-3 rounded-control bg-canvas/60 p-4">
          <h3 className="font-display text-2xl font-normal">Payer</h3>
          {student?.payers.length ? student.payers.map((payer) => (
            <div key={`${payer.accountName}-${payer.name}`} className="mt-5">
              <p className="text-sm">{payer.accountId ? <Link href={`/schools/${schoolId}/families/${payer.accountId}`} className="hover:text-brand">{payer.name}</Link> : payer.name}</p>
              <p className="mt-1 text-xs text-brand">{payer.selfPaying ? "Self-paying student" : payer.accountName}</p>
              {payer.email ? <p className="mt-2 text-sm text-muted">{payer.email}</p> : null}
              {payer.phone ? <p className="mt-1 text-sm text-muted">{payer.phone}</p> : null}
            </div>
          )) : <p className="mt-4 text-sm text-muted">No billing account attached.</p>}
          </div>
        </section>
        </div>
      </LessonDrawerShell>
  );
}

function ReschedulePermission({ allowed, blockedReason, canManage, onChange }: {
  allowed: boolean;
  blockedReason: string | null;
  canManage: boolean;
  onChange: (allowed: boolean, reason: string) => Promise<{ ok: boolean; message: string }>;
}) {
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(nextAllowed: boolean) {
    setSaving(true);
    setMessage("");
    const result = await onChange(nextAllowed, reason);
    setMessage(result.message);
    if (result.ok) setReason("");
    setSaving(false);
  }

  if (allowed && !canManage) return null;

  return (
    <section className={`rounded-card p-5 ${allowed ? "bg-surface-raised" : "bg-danger/5"}`}>
      {allowed ? (
        <details>
          <summary className="cursor-pointer text-sm text-muted hover:text-ink">Lesson settings</summary>
          <div className="mt-4 rounded-control bg-canvas/55 p-4">
            <p className="text-sm font-medium">Rescheduling is available</p>
            <p className="mt-2 text-sm leading-6 text-muted">Use this exception only when this particular lesson must stay fixed. Blocking it prevents the family, teacher, and owner from starting a reschedule.</p>
          </div>
          <label className="mt-5 block" htmlFor="reschedule-block-reason"><span className="text-sm">Why can’t this lesson be moved?</span><span className="mt-1 block text-xs leading-5 text-muted">A reason is required and will appear wherever rescheduling is unavailable.</span><input id="reschedule-block-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={300} placeholder="For example: recital, exam, or fixed room booking" aria-describedby="reschedule-block-help" className="mt-3 w-full rounded-control border border-line bg-canvas/60 px-3 py-2.5 text-sm outline-none placeholder:text-muted/70 focus:border-brand" /></label>
          <p id="reschedule-block-help" className="mt-2 text-xs leading-5 text-muted">{reason.trim() ? "This lesson will remain at its current date and time." : "Enter the reason above to enable the blocking action."}</p>
          <button type="button" disabled={saving || !reason.trim()} onClick={() => save(false)} className="mt-4 rounded-control border border-danger/45 bg-danger/10 px-4 py-2.5 text-sm text-danger transition hover:bg-danger/15 disabled:bg-transparent">{saving ? "Saving…" : "Block rescheduling for this lesson"}</button>
          <p className="mt-4 text-xs leading-5 text-muted">Past or completed lessons cannot be rescheduled regardless of this setting.</p>
        </details>
      ) : <><h3 className="font-display text-2xl font-normal">Rescheduling blocked</h3><p className="mt-3 text-sm leading-6 text-muted">This lesson must remain at its current date and time.</p>{blockedReason ? <div className="mt-4 rounded-control bg-canvas/55 p-4"><p className="text-xs uppercase tracking-[0.1em] text-muted">Reason</p><p className="mt-2 text-sm leading-6">{blockedReason}</p></div> : null}{canManage ? <button type="button" disabled={saving} onClick={() => save(true)} className="text-action mt-5 text-sm text-brand">{saving ? "Saving…" : "Allow rescheduling again"}</button> : null}</>}
      {message ? <p className="mt-3 text-xs text-muted" aria-live="polite">{message}</p> : null}
    </section>
  );
}

function formatCalendarDate(dateKey: string) {
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }).format(fromKey(dateKey));
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[6rem_1fr] gap-5 rounded-control px-3 py-3 text-sm odd:bg-canvas/55">
      <dt className="text-muted">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
