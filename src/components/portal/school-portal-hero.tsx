import type { ReactNode } from "react";
import { CommonTimeLogo } from "@/components/brand/common-time-logo";

export function SchoolPortalHero({
  schoolName,
  logoUrl,
  action,
}: {
  schoolName: string;
  logoUrl: string | null;
  action?: ReactNode;
}) {
  return <>
    <header className="mb-6 flex items-center justify-between gap-5">
      <CommonTimeLogo priority className="w-36 sm:w-44" />
      {action}
    </header>
    <section className="overflow-hidden rounded-card border border-line bg-surface-raised shadow-[var(--ui-shadow-soft)]">
      <div className="h-2 bg-brand" />
      <div className="flex items-center gap-5 p-5 sm:gap-7 sm:p-7">
        {logoUrl ? <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-control bg-surface sm:size-24">
          <img /* eslint-disable-line @next/next/no-img-element */ src={logoUrl} alt={`${schoolName} logo`} className="max-h-full max-w-full object-contain" />
        </div> : <div aria-hidden="true" className="grid size-20 shrink-0 place-items-center rounded-control bg-brand font-display text-4xl text-canvas sm:size-24">{schoolName.slice(0, 1).toUpperCase()}</div>}
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-brand">Family portal</p>
          <h1 className="mt-2 font-display text-3xl leading-tight text-ink sm:text-5xl">{schoolName}</h1>
        </div>
      </div>
    </section>
  </>;
}
