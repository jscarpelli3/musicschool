"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  previewLessonRequest,
  submitLessonRequest,
} from "@/app/portal/lesson-request-actions";
import { HoldToConfirm } from "@/components/ui/hold-to-confirm";
import { PendingActionStatus } from "@/components/ui/pending-action-status";
type Kind = "cancellation" | "reschedule";
type Preview =
  Awaited<ReturnType<typeof previewLessonRequest>> extends infer R
    ? R extends { ok: true; preview: infer P }
      ? P
      : never
    : never;
type Choice = {
  kind: Kind;
  resolution: "cancel" | "reschedule" | "lesson_credit";
  title: string;
  summary: string;
};
type SchoolContact = {
  name: string;
  phone: string | null;
  email: string | null;
};
const accountingPresentation: Record<
  string,
  { label: string; detail: string; className: string }
> = {
  unaccounted: {
    label: "Not yet invoiced",
    detail: "This lesson has not been included on an invoice.",
    className: "border-line bg-surface text-muted",
  },
  draft: {
    label: "Draft invoice",
    detail:
      "This lesson is on an editable invoice that has not been finalized.",
    className: "border-ink/25 bg-ink/10 text-ink",
  },
  locked: {
    label: "Invoiced · approval pending",
    detail: "This lesson is on a locked invoice that has not been approved.",
    className: "border-brand/40 bg-brand/10 text-brand",
  },
  approved: {
    label: "You approved these charges",
    detail:
      "The school has not charged your saved payment method yet. There is nothing else you need to do.",
    className: "border-brand/60 bg-brand/15 text-brand",
  },
  paid: {
    label: "Paid",
    detail:
      "Payment for the invoice containing this lesson has been completed.",
    className: "border-brand bg-brand text-canvas",
  },
};
export function LessonRequestControls({
  lessonId,
  timeZone,
  schoolContact,
  pendingRequest,
  requestedAction,
  onActionDismissed,
  onRequestSubmitted,
}: {
  lessonId: string;
  timeZone: string;
  schoolContact: SchoolContact;
  pendingRequest: {
    id: string;
    type: string;
    status: string;
    requestedAt: string;
  } | null;
  requestedAction: Kind | null;
  onActionDismissed: () => void;
  onRequestSubmitted: (request: {
    id: string;
    type: string;
    status: string;
    requestedAt: string;
  }) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition(),
    [previews, setPreviews] = useState<{
      cancellation: Preview;
      reschedule: Preview;
    } | null>(null),
    [note, setNote] = useState(""),
    [receipt, setReceipt] = useState<{
      at: string;
      automatic: boolean;
      kind: Kind;
    } | null>(null),
    [message, setMessage] = useState("");
  const closeRef = useRef<HTMLButtonElement>(null),
    dialogRef = useRef<HTMLElement>(null);
  const choice: Choice | null = requestedAction === "reschedule"
    ? {
        kind: "reschedule",
        resolution: "reschedule",
        title: "Request a different time",
        summary: `${schoolContact.name} will be notified that you would like another lesson time and will reach out to arrange it with you.`,
      }
    : requestedAction === "cancellation"
      ? {
          kind: "cancellation",
          resolution: "cancel",
          title: "Cancel this lesson",
          summary: `${schoolContact.name} will be notified that you would like to cancel this lesson.`,
        }
      : null;
  useEffect(() => {
    if (pendingRequest) return;
    let active = true;
    startTransition(async () => {
      try {
        const cancellation = await previewLessonRequest(
          lessonId,
          "cancellation",
        );
        if (!cancellation.ok) {
          if (active) setMessage(cancellation.message);
          return;
        }
        const reschedule = await previewLessonRequest(lessonId, "reschedule");
        if (!reschedule.ok) {
          if (active) setMessage(reschedule.message);
          return;
        }
        if (active)
          setPreviews({
            cancellation: cancellation.preview,
            reschedule: reschedule.preview,
          });
      } catch {
        if (active)
          setMessage(
            "The policy check did not finish. Nothing was submitted; close this lesson and try again.",
          );
      }
    });
    return () => {
      active = false;
    };
  }, [lessonId, pendingRequest]);
  useEffect(() => {
    if (!requestedAction) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onActionDismissed();
      }
      if (event.key === "Tab") {
        const controls = Array.from(
            dialogRef.current?.querySelectorAll<HTMLElement>(
              'button,[href],[tabindex]:not([tabindex="-1"])',
            ) ?? [],
          ),
          first = controls[0],
          last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onActionDismissed, requestedAction]);
  async function submit() {
    if (!choice)
      return {
        ok: false,
        message: "Choose what you would like the school to do.",
      };
    try {
      const submittedChoice = choice;
      const result = await submitLessonRequest(
        lessonId,
        submittedChoice.kind,
        submittedChoice.resolution,
        note,
      );
      if (!result.ok) return result;
      const automatic = result.result === "automatically_approved";
      setReceipt({
        at: result.requestedAt,
        automatic,
        kind: submittedChoice.kind,
      });
      onRequestSubmitted({
        id: result.requestId,
        type: submittedChoice.kind,
        status: automatic ? "approved" : "pending",
        requestedAt: result.requestedAt,
      });
      onActionDismissed();
      setNote("");
      router.refresh();
      return {
        ok: true,
        message: automatic
          ? "Lesson returned for rescheduling."
          : `${submittedChoice.kind === "reschedule" ? "Reschedule" : "Cancellation"} request sent.`,
      };
    } catch {
      return {
        ok: false,
        message:
          "The request did not finish. Nothing is assumed; reload once before trying again.",
      };
    }
  }
  if (receipt)
    return (
      <section className="mt-8 border-l-2 border-brand pl-5">
        <h3 className="font-display text-2xl">
          {receipt.automatic
            ? "Lesson ready to reschedule"
            : `${receipt.kind === "reschedule" ? "Reschedule" : "Cancellation"} request sent`}
        </h3>
        <p className="mt-3 text-sm leading-6">
          Recorded{" "}
          {new Intl.DateTimeFormat("en-US", {
            timeZone,
            dateStyle: "long",
            timeStyle: "short",
          }).format(new Date(receipt.at))}
          .
        </p>
        <p className="mt-2 text-sm leading-6 text-muted">
          {receipt.automatic
            ? "The scheduled occurrence was cancelled and the lesson is now available to schedule for another time."
            : "This recorded time determines how the policy applies. The lesson remains scheduled until the school confirms a change."}
        </p>
        <p className="mt-3 text-xs text-muted">The school has been notified.</p>
      </section>
    );
  if (pendingRequest)
    return (
      <section className="mt-8 border-l-2 border-brand pl-5">
        <h3 className="font-display text-2xl">
          {pendingRequest.type === "reschedule"
            ? "Reschedule requested"
            : "Cancellation requested"}
        </h3>
        <p className="mt-3 text-sm leading-6">
          Recorded{" "}
          {new Intl.DateTimeFormat("en-US", {
            timeZone,
            dateStyle: "long",
            timeStyle: "short",
          }).format(new Date(pendingRequest.requestedAt))}
          .
        </p>
        <p className="mt-2 text-sm leading-6 text-muted">
          The lesson remains scheduled while the school reviews this request.
          You cannot submit another change for this lesson until the school
          responds.
        </p>
        <p className="mt-3 text-xs text-muted">The school has been notified.</p>
      </section>
    );
  if (!requestedAction && !choice) return null;
  if (!previews)
    return (
      <section className="mt-6 rounded-control bg-surface p-5">
        <PendingActionStatus
          pending={pending}
          label="Checking the lesson and school policy…"
          slowLabel="The policy check is taking longer than usual. Nothing has been submitted."
        />
        {message ? (
          <p role="alert" className="mt-4 border-l-2 border-danger pl-4 text-sm leading-6 text-danger">
            {message}
          </p>
        ) : null}
      </section>
    );
  const preview = previews[choice?.kind ?? requestedAction ?? "cancellation"];
  const accounting =
    accountingPresentation[preview.accounting_state] ??
    accountingPresentation.unaccounted;
  return (
    <>
      {choice ? (
        <div
          data-nested-modal
          className="fixed inset-0 z-[100]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="family-change-confirm-title"
        >
          <button
            type="button"
            aria-label="Close confirmation"
            onClick={() => {
              onActionDismissed();
            }}
            className="fixed inset-0 bg-[var(--ui-overlay)]"
          />
          <section
            ref={dialogRef}
            className="fixed left-1/2 top-1/2 z-[101] max-h-[calc(100dvh-2rem)] w-[min(38rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-brand bg-canvas p-6 shadow-xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-5">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-brand">
                  Confirm lesson change
                </p>
                <h2
                  id="family-change-confirm-title"
                  className="mt-3 font-display text-4xl"
                >
                  {choice.title}
                </h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={() => {
                  onActionDismissed();
                }}
                className="text-sm text-muted hover:text-ink"
              >
                Close
              </button>
            </div>
            <p className="mt-6 text-sm leading-6">{choice.summary}</p>
            {preview.policy_available ? (
              <div className="mt-4 border-l-2 border-brand pl-4">
                <p className="text-sm leading-6 text-muted">
                  The school requires {preview.cutoff_hours} hours’ notice. {preview.policy_guidance}
                </p>
                {!preview.within_policy_window && preview.late_lesson_resolution === "count_as_serviced" ? (
                  <p className="mt-2 text-sm leading-6 text-danger">
                    The policy normally keeps the original charge and does not provide a replacement lesson.
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-3 text-sm leading-6 text-muted">
                The school has not published a cancellation policy. Nothing changes until the school responds.
              </p>
            )}
            <div className="mt-4">
              <span className={`inline-flex rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] ${accounting.className}`}>
                {accounting.label}
              </span>
              <p className="mt-2 text-xs leading-5 text-muted">{accounting.detail}</p>
            </div>
            <label className="mt-6 block"><span className="text-sm font-medium">Add a note <span className="font-normal text-muted">(optional)</span></span><textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} rows={4} placeholder={choice.kind === "reschedule" ? "Share days, times, or anything else that would help…" : "Tell the school anything they should know…"} className="mt-2 w-full rounded-control border border-line bg-surface px-3 py-3 text-sm outline-none transition focus:border-brand" /><span className="mt-1 block text-right text-xs text-muted">{note.length}/1000</span></label>
            <div className="mt-7">
              <HoldToConfirm
                action={submit}
                idleLabel="Hold to send request"
                holdingLabel="Keep holding…"
                submittingLabel="Recording and notifying the school…"
                successLabel="Recorded"
              />
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
