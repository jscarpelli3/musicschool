"use client";

import { useEffect, useState, useTransition } from "react";
import { HoldToConfirm } from "@/components/ui/hold-to-confirm";
import {
  loadPortalRescheduleSlots,
  reschedulePortalLessonToOpenSlot,
} from "@/app/portal/lesson-request-actions";

type Slot = {
  teacher_id: string;
  teacher_name: string;
  starts_at: string;
  ends_at: string;
};

export function PortalRescheduleSlots({
  lessonId,
  timeZone,
  disabled,
  previewSlots,
  onRequestDifferentTime,
}: {
  lessonId: string;
  timeZone: string;
  disabled: boolean;
  previewSlots?: Slot[];
  onRequestDifferentTime?: () => void;
}) {
  const [loading, startTransition] = useTransition();
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [message, setMessage] = useState("");
  const date = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  });

  useEffect(() => {
    if (previewSlots || disabled) return;
    startTransition(async () => {
      const result = await loadPortalRescheduleSlots(lessonId);
      setSlots(result.slots);
      setMessage(result.ok ? "" : result.message);
    });
  }, [disabled, lessonId, previewSlots]);

  const visibleSlots = previewSlots ?? slots;
  return (
    <section className="mt-6 rounded-control bg-surface p-5 sm:p-6">
      <h3 className="font-display text-2xl">Reschedule this lesson</h3>
      <p className="mt-2 text-sm leading-6 text-muted">
        Choose an open time below. Times are taken from the teachers’ saved
        availability.
      </p>
      {disabled ? (
        <p className="mt-5 text-sm leading-6 text-muted">
          This lesson cannot be moved directly online, but you can ask the
          school for another time.
        </p>
      ) : null}
      {loading ? (
        <p className="mt-5 text-sm text-muted">Checking teacher schedules…</p>
      ) : null}
      {!disabled && !loading && visibleSlots.length ? (
        <div className="mt-5 grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
          {visibleSlots.map((slot) => {
            const activeSlot =
              selected?.teacher_id === slot.teacher_id &&
              selected.starts_at === slot.starts_at;
            return (
              <button
                key={`${slot.teacher_id}-${slot.starts_at}`}
                type="button"
                onClick={() => setSelected(slot)}
                className={`rounded-control border p-3 text-left text-sm ${activeSlot ? "border-brand bg-brand/10" : "border-line hover:border-brand"}`}
              >
                <span className="block font-medium">
                  {date.format(new Date(slot.starts_at))} ·{" "}
                  {time.format(new Date(slot.starts_at))}
                </span>
                <span className="mt-1 block text-xs text-muted">
                  {slot.teacher_name} · until{" "}
                  {time.format(new Date(slot.ends_at))}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
      {!disabled && !loading && !visibleSlots.length ? (
        <p className="mt-5 rounded-control bg-surface-raised p-4 text-sm leading-6 text-muted">
          No open teacher times are currently listed.
        </p>
      ) : null}
      {selected && !previewSlots ? (
        <div className="mt-5">
          <HoldToConfirm
            action={() =>
              reschedulePortalLessonToOpenSlot(
                lessonId,
                selected.teacher_id,
                selected.starts_at,
              )
            }
            idleLabel="Hold to reschedule"
            successLabel="Lesson rescheduled"
            refreshOnSuccess
          />
        </div>
      ) : null}
      {selected && previewSlots ? (
        <p className="mt-5 rounded-control bg-surface-raised p-4 text-sm text-muted">
          In the family portal, holding the confirmation button here
          reschedules the lesson to this time.
        </p>
      ) : null}
      {message ? (
        <div role="status" className="mt-4 border-l-2 border-danger pl-4">
          <p className="text-sm leading-6 text-danger">{message}</p>
        </div>
      ) : null}
      {onRequestDifferentTime ? (
        <button
          type="button"
          onClick={onRequestDifferentTime}
          className="mt-5 text-sm font-medium text-brand underline underline-offset-4"
        >
          {visibleSlots.length
            ? "None of these work — request a different time"
            : "Request a different time"}
        </button>
      ) : null}
    </section>
  );
}
