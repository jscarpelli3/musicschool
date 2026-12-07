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
    <div aria-hidden="true" className="absolute -right-16 -top-24 size-72 rounded-full border-[3rem] border-canvas/10" />
    <div aria-hidden="true" className="absolute -bottom-24 right-28 size-52 rounded-full border-[2rem] border-canvas/10" />
    <div className="relative flex min-h-64 flex-col justify-between gap-10 p-6 sm:min-h-72 sm:p-9">
      <div className="flex items-start justify-between gap-5">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-canvas/75">Family portal</p>
        {action ? <div className="rounded-control bg-canvas p-1 text-ink shadow-sm">{action}</div> : null}
      </div>
      <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-end sm:gap-8">
        {logoUrl ? <div className="grid min-h-28 min-w-28 place-items-center rounded-card bg-surface-raised p-4 shadow-[var(--ui-shadow-soft)] sm:min-h-36 sm:min-w-36">
          <img /* eslint-disable-line @next/next/no-img-element */ src={logoUrl} alt={`${schoolName} logo`} className="max-h-24 max-w-48 object-contain sm:max-h-28 sm:max-w-56" />
        </div> : <div aria-hidden="true" className="grid size-28 place-items-center rounded-card bg-canvas font-display text-5xl text-brand shadow-[var(--ui-shadow-soft)] sm:size-36 sm:text-6xl">{schoolName.slice(0, 1).toUpperCase()}</div>}
        <h1 className="max-w-3xl font-display text-4xl leading-[0.95] text-canvas sm:text-6xl">{schoolName}</h1>
      </div>
    </div>
  </section>;
}
