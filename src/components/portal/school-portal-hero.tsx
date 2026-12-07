import type { ReactNode } from "react";

export function SchoolPortalHero({
  schoolName,
  logoUrl,
  action,
}: {
  schoolName: string;
  logoUrl: string | null;
  action?: ReactNode;
}) {
  return <section className="relative overflow-hidden rounded-card bg-brand text-canvas shadow-[var(--ui-shadow-medium)]">
    <div className="flex min-h-60 flex-col justify-between gap-10 p-6 sm:min-h-64 sm:p-9">
      <div className="flex items-start justify-between gap-5">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-canvas/75">Family portal</p>
        {action}
      </div>
      <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-end sm:gap-8">
        {logoUrl ? <div className="grid size-28 shrink-0 place-items-center overflow-hidden rounded-control bg-surface-raised shadow-[var(--ui-shadow-soft)] sm:size-32">
          <img /* eslint-disable-line @next/next/no-img-element */ src={logoUrl} alt={`${schoolName} logo`} className="max-h-full max-w-full object-contain" />
        </div> : <div aria-hidden="true" className="grid size-28 shrink-0 place-items-center rounded-control bg-canvas font-display text-5xl text-brand shadow-[var(--ui-shadow-soft)] sm:size-32 sm:text-6xl">{schoolName.slice(0, 1).toUpperCase()}</div>}
        <h1 className="max-w-3xl font-display text-4xl leading-[0.95] text-canvas sm:text-6xl">{schoolName}</h1>
      </div>
    </div>
  </section>;
}
