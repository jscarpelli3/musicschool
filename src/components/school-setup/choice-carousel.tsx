"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { MdArrowBack, MdArrowForward } from "react-icons/md";

export function ChoiceCarousel({ label, selectedValue, children }: { label: string; selectedValue: string; children: ReactNode }) {
  const rail = useRef<HTMLDivElement>(null);
  const move = (direction: -1 | 1) => {
    const container = rail.current;
    if (!container) return;
    const step = Math.max(240, container.clientWidth * 0.78);
    const next = Math.max(0, Math.min(container.scrollLeft + direction * step, container.scrollWidth - container.clientWidth));
    container.scrollTo({ left: next, behavior: "smooth" });
  };
  useEffect(() => {
    const container = rail.current;
    const selected = container?.querySelector<HTMLElement>("[data-choice-selected='true']");
    if (!container || !selected) return;
    const containerRect = container.getBoundingClientRect();
    const selectedRect = selected.getBoundingClientRect();
    const selectedStart = container.scrollLeft + selectedRect.left - containerRect.left;
    const selectedEnd = selectedStart + selectedRect.width;
    const visibleStart = container.scrollLeft;
    const visibleEnd = visibleStart + container.clientWidth;
    const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
    if (selectedStart < visibleStart) container.scrollTo({ left: Math.max(0, Math.min(selectedStart, maxScroll)), behavior: "smooth" });
    else if (selectedEnd > visibleEnd) container.scrollTo({ left: Math.max(0, Math.min(selectedEnd - container.clientWidth, maxScroll)), behavior: "smooth" });
  }, [selectedValue]);

  return <div role="region" aria-label={label} className="w-full min-w-0 max-w-full overflow-hidden [contain:inline-size]">
    <div className="mb-4 flex items-center justify-between gap-4">
      <p className="text-xs text-muted">Scroll or use the arrows to explore.</p>
      <div className="flex gap-2">
        <button type="button" onClick={() => move(-1)} aria-label={`Show previous ${label.toLowerCase()}`} className="grid size-9 place-items-center rounded-full bg-surface text-muted transition hover:bg-brand/10 hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><MdArrowBack aria-hidden="true" className="block size-5" /></button>
        <button type="button" onClick={() => move(1)} aria-label={`Show next ${label.toLowerCase()}`} className="grid size-9 place-items-center rounded-full bg-surface text-muted transition hover:bg-brand/10 hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"><MdArrowForward aria-hidden="true" className="block size-5" /></button>
      </div>
    </div>
    <div ref={rail} className="flex w-full min-w-0 max-w-full snap-x snap-mandatory gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain pb-4 [scrollbar-width:thin]">{children}</div>
  </div>;
}
