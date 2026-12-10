"use client";

import type { ChangeEvent, RefObject } from "react";

type UploadResult = { ok: boolean; message: string };

export function ImageUploadControls({
  id,
  inputName,
  chooserLabel,
  uploadLabel,
  pendingLabel = "Uploading…",
  maxSizeMb,
  inputRef,
  selectedFileName,
  hasFile,
  pending,
  result,
  onChange,
  onUpload,
  compact = false,
}: {
  id: string;
  inputName: string;
  chooserLabel: string;
  uploadLabel: string;
  pendingLabel?: string;
  maxSizeMb: number;
  inputRef: RefObject<HTMLInputElement | null>;
  selectedFileName?: string;
  hasFile: boolean;
  pending: boolean;
  result: UploadResult | null;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onUpload: () => void;
  compact?: boolean;
}) {
  return (
    <div className="w-full min-w-0 max-w-full overflow-hidden">
      <p className={`font-medium text-ink ${compact ? "text-xs" : "text-sm"}`}>{chooserLabel}</p>
      <input
        ref={inputRef}
        id={id}
        name={inputName}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={pending}
        onChange={onChange}
        className="sr-only"
      />
      <div className={`mt-2 flex min-w-0 max-w-full flex-col items-start gap-2 ${compact ? "text-xs" : "text-sm"}`}>
        <label
          htmlFor={id}
          aria-disabled={pending}
          className={`inline-flex max-w-full cursor-pointer items-center rounded-control border border-dashed border-brand bg-canvas font-medium text-brand transition hover:bg-surface-raised ${pending ? "pointer-events-none cursor-wait opacity-60" : ""} ${compact ? "px-3 py-2 text-xs" : "px-4 py-2.5 text-sm"}`}
        >
          Choose image
        </label>
        <span className="block w-full min-w-0 truncate text-muted" title={selectedFileName}>
          {selectedFileName ?? "No image chosen"}
        </span>
      </div>
      {!compact ? <p className="mt-2 text-xs text-muted">JPG, PNG, or WebP · {maxSizeMb} MB maximum</p> : null}
      <button
        type="button"
        disabled={!hasFile || pending}
        onClick={onUpload}
        className={`max-w-full rounded-control bg-ink font-medium text-canvas transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-40 ${compact ? "mt-2 px-3 py-2 text-xs" : "mt-4 px-5 py-3 text-sm"}`}
      >
        {pending ? pendingLabel : uploadLabel}
      </button>
      {result ? <p role="status" aria-live="polite" className={`mt-3 text-sm ${result.ok ? "text-brand" : "text-danger"}`}>{result.message}</p> : null}
    </div>
  );
}
