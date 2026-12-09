"use client";

import { useEffect, useId, useRef, type RefObject } from "react";
import { createPortal, useFormStatus } from "react-dom";
import { MdAutorenew } from "react-icons/md";

function ConfirmationActions({ formId, confirmLabel, pendingLabel, onCancel, cancelRef }: {
  formId: string;
  confirmLabel: string;
  pendingLabel: string;
  onCancel: () => void;
  cancelRef: RefObject<HTMLButtonElement | null>;
}) {
  const { pending } = useFormStatus();
  return <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
    <button ref={cancelRef} type="button" disabled={pending} onClick={onCancel} className="rounded-control border border-line px-4 py-2.5 text-sm text-ink transition hover:border-brand disabled:cursor-wait disabled:opacity-50">Keep current</button>
    <button type="submit" form={formId} disabled={pending} aria-busy={pending} className="inline-flex min-w-36 items-center justify-center gap-2 rounded-control bg-brand px-4 py-2.5 text-sm text-surface transition hover:opacity-90 disabled:cursor-wait disabled:opacity-75">
      {pending ? <><MdAutorenew aria-hidden="true" className="size-4 animate-spin" />{pendingLabel}</> : confirmLabel}
    </button>
  </div>;
}

export function ChoiceConfirmationDialog({
  open,
  title,
  description,
  confirmLabel,
  pendingLabel,
  formId,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  pendingLabel: string;
  formId: string;
  onCancel: () => void;
}) {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onCancel, open]);

  if (!open) return null;

  const portalRoot = document.querySelector<HTMLElement>("[data-school-theme]") ?? document.body;
  return createPortal(
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <button type="button" aria-label="Cancel change" onClick={onCancel} className="fixed inset-0 border-0 bg-[var(--ui-overlay)]" />
      <section className="fixed left-1/2 top-1/2 z-[101] w-[calc(100vw_-_2rem)] max-w-[30rem] -translate-x-1/2 -translate-y-1/2 overflow-x-hidden rounded-card bg-surface p-6 shadow-xl sm:p-8">
        <h2 id={titleId} className="font-display text-3xl">{title}</h2>
        <p className="mt-3 text-sm leading-6 text-muted">{description}</p>
        <ConfirmationActions formId={formId} confirmLabel={confirmLabel} pendingLabel={pendingLabel} onCancel={onCancel} cancelRef={cancelRef} />
      </section>
    </div>,
    portalRoot,
  );
}
