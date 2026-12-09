"use client";

import { useState } from "react";
import { HoldToConfirm } from "@/components/ui/hold-to-confirm";

type Result = { ok: boolean; message: string };

export function LessonOutcomeForm({
  action,
}: {
  action: (outcome: string, staffNotes: string, familyNotes: string) => Promise<Result>;
}) {
  const [outcome, setOutcome] = useState("completed");
  const [notes, setNotes] = useState("");
  const [shareWithFamily, setShareWithFamily] = useState(false);
  const labels: Record<string, string> = {
    completed: "taught as planned",
    no_show: "student did not attend",
  };

  return (
    <div className="mt-6 rounded-control bg-surface-raised p-5">
      <h3 className="font-display text-2xl">Log this lesson</h3>
      <div className="mt-4 grid gap-2">
        {Object.entries(labels).map(([value, label]) => (
          <label key={value} className="flex cursor-pointer items-center gap-3 rounded-control border border-line bg-surface px-4 py-3 text-sm transition hover:border-brand/60 has-[:checked]:border-brand has-[:checked]:bg-brand/10">
            <input type="radio" name="outcome" value={value} checked={outcome === value} onChange={() => setOutcome(value)} />
            <span className="capitalize">{label}</span>
          </label>
        ))}
      </div>
      <label className="mt-5 block">
        <span className="text-xs text-muted">Notes (optional)</span>
        <textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={2000} rows={3} placeholder="Add anything worth remembering about this lesson…" className="mt-2 w-full resize-y border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-brand" />
      </label>
      <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-control border border-line bg-surface px-4 py-3">
        <input type="checkbox" checked={shareWithFamily} onChange={(event) => setShareWithFamily(event.target.checked)} className="mt-0.5" />
        <span>
          <span className="block text-sm">Share this note with the family</span>
          <span className="mt-1 block text-xs leading-5 text-muted">Off by default. When selected, the note appears with this lesson in the family portal.</span>
        </span>
      </label>
      <div className="mt-5">
        <HoldToConfirm
          action={() => action(outcome, shareWithFamily ? "" : notes, shareWithFamily ? notes : "")}
          idleLabel={`Hold to record: ${labels[outcome]}`}
          successLabel="Lesson logged"
          refreshOnSuccess
        />
      </div>
    </div>
  );
}
