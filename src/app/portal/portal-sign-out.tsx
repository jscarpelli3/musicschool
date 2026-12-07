import { AppSignOut } from "@/components/auth/app-sign-out";

export function PortalSignOut({ label = "Sign out", onBrand = false }: { label?: string; onBrand?: boolean }) {
  return <AppSignOut label={label} destination="/portal" className={onBrand
    ? "rounded-control border border-canvas/45 bg-transparent px-4 py-2 text-sm text-canvas transition hover:bg-canvas/10"
    : "rounded-control border border-line bg-surface px-4 py-2 text-sm text-muted transition hover:-translate-y-px hover:border-brand hover:text-ink"} />;
}
