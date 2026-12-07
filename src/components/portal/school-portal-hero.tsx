import type { ReactNode } from "react";
import { CommonTimeLogo } from "@/components/brand/common-time-logo";
import { RoughCorner, ScratchUnderline } from "@/components/ui/sketch-accents";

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
    <section className="relative overflow-hidden rounded-card border border-line bg-surface-raised shadow-[var(--ui-shadow-soft)]">
      <RoughCorner className="pointer-events-none absolute -left-px -top-px h-24 w-44 text-brand sm:h-28 sm:w-52" />
      <div className="relative flex items-center gap-5 p-5 sm:gap-7 sm:p-7">
        {logoUrl ? <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-control bg-surface sm:size-24">
          <img /* eslint-disable-line @next/next/no-img-element */ src={logoUrl} alt={`${schoolName} logo`} className="max-h-full max-w-full object-contain" />
        </div> : <div aria-hidden="true" className="grid size-20 shrink-0 place-items-center rounded-control bg-brand font-display text-4xl text-canvas sm:size-24">{schoolName.slice(0, 1).toUpperCase()}</div>}
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-brand">Family portal</p>
          <h1 className="mt-2 font-display text-3xl leading-tight text-ink sm:text-5xl">{schoolName}</h1>
          <ScratchUnderline className="mt-1 h-3 w-36 text-brand sm:w-52" />
        </div>
      </div>
    </section>
  </>;
}
