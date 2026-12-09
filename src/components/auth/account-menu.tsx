"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MdPersonOutline } from "react-icons/md";
import { AppSignOut } from "@/components/auth/app-sign-out";

export function AccountMenu({ avatarUrl, role, placement = "header" }: { avatarUrl?: string | null; role: string; placement?: "header" | "sidebar" }) {
  if (placement === "sidebar") {
    return <div className="flex min-w-0 items-center gap-3">
      <Link href="/profile#avatar" aria-label="Change your avatar" className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-surface text-muted transition hover:border-brand hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
        {avatarUrl ? <img /* eslint-disable-line @next/next/no-img-element */ src={avatarUrl} alt="Your avatar" className="h-full w-full object-cover" /> : <MdPersonOutline aria-hidden="true" className="size-6" />}
      </Link>
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-[0.12em] text-muted">{role}</p>
        <div className="mt-1 flex items-center gap-3 text-xs">
          <Link href="/profile#profile-info" className="font-medium text-ink underline decoration-line underline-offset-4 transition hover:text-brand">Profile info</Link>
          <AppSignOut className="text-muted underline decoration-line underline-offset-4 transition hover:text-danger" />
        </div>
      </div>
    </div>;
  }

  return <HeaderAccountMenu avatarUrl={avatarUrl} role={role} />;
}

function HeaderAccountMenu({ avatarUrl, role }: { avatarUrl?: string | null; role: string }) {
  const [open, setOpen] = useState(false);
  const [popoverTop, setPopoverTop] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function close(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  return (
    <div ref={containerRef} className="relative" onMouseEnter={() => setOpen(true)}>
      <div className="flex items-center gap-1">
        <button type="button" aria-label="Open account menu" aria-expanded={open} onClick={(event) => { setPopoverTop(event.currentTarget.getBoundingClientRect().bottom + 6); setOpen((value) => !value); }} className="grid h-12 w-12 place-items-center overflow-hidden rounded-full border border-line bg-surface text-muted transition hover:border-brand hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
          {avatarUrl ? <img /* eslint-disable-line @next/next/no-img-element */ src={avatarUrl} alt="Your avatar" className="h-full w-full object-cover" /> : <MdPersonOutline aria-hidden="true" className="h-6 w-6" />}
        </button>
      </div>
      {open ? (
        <div
          style={{ top: popoverTop }}
          className="ui-card fixed left-2 right-2 z-[100] overflow-hidden p-2 sm:absolute sm:left-auto sm:right-0 sm:!top-full sm:w-48"
          onFocusCapture={() => setOpen(true)}
        >
          <p className="px-3 pb-2 pt-1 text-[10px] uppercase tracking-[0.12em] text-muted">{role}</p>
          <Link href="/profile#avatar" onClick={() => setOpen(false)} className="block rounded-control px-3 py-2 text-sm text-ink transition hover:bg-brand/10">Avatar</Link>
          <Link href="/profile#profile-info" onClick={() => setOpen(false)} className="block rounded-control px-3 py-2 text-sm text-ink transition hover:bg-brand/10">Profile info</Link>
          <div className="mt-1 border-t border-line pt-1">
            <AppSignOut className="w-full rounded-control px-3 py-2 text-left text-sm text-danger transition hover:bg-danger/10" />
          </div>
        </div>
      ) : null}
    </div>
  );
}
