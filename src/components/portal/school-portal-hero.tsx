import type { ReactNode } from "react";
import { CommonTimeLogo } from "@/components/brand/common-time-logo";
import { PencilRule, RoughCorner } from "@/components/ui/sketch-accents";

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
    <section className="relative px-4 py-5 sm:px-6 sm:py-7">
      <RoughCorner className="pointer-events-none absolute left-0 top-0 h-24 w-44 text-brand sm:h-28 sm:w-56" />
      <div className="relative flex items-center gap-5 sm:gap-7">
        {logoUrl ? <div className="grid size-20 shrink-0 place-items-center overflow-hidden sm:size-24">
          <img /* eslint-disable-line @next/next/no-img-element */ src={logoUrl} alt={`${schoolName} logo`} className="max-h-full max-w-full object-contain" />
        </div> : <div aria-hidden="true" className="grid size-20 shrink-0 place-items-center bg-brand font-display text-4xl text-canvas sm:size-24">{schoolName.slice(0, 1).toUpperCase()}</div>}
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-brand">Family portal</p>
          <h1 className="mt-2 font-display text-3xl leading-tight text-ink sm:text-5xl">{schoolName}</h1>
        </div>
      </div>
    </section>
    <PencilRule className="mt-5 h-3 w-full text-line" />
  </>;
}
