import Link from "next/link";
import type { IconType } from "react-icons";
import { MdCreditCard, MdMoveToInbox, MdNotifications, MdPalette, MdPolicy, MdSchool, MdTune } from "react-icons/md";

const tabs = [
  { key: "info", label: "School info", path: "setup", icon: MdSchool },
  { key: "offerings", label: "Lessons & classes", path: "products", icon: MdTune },
  { key: "policies", label: "Policies & documents", path: "policies", icon: MdPolicy },
  { key: "payments", label: "Payments", path: "payments", icon: MdCreditCard },
  { key: "notifications", label: "Notifications", path: "notification-settings", icon: MdNotifications },
  { key: "appearance", label: "Appearance", path: "appearance", icon: MdPalette },
  { key: "transfer", label: "Smart transfer", path: "transfer", icon: MdMoveToInbox },
] as const;

export type SetupTab = (typeof tabs)[number]["key"];

export function SetupNav({ schoolId, active }: { schoolId: string; active: SetupTab }) {
  return (
    <nav className="ct-rule-y relative mt-9 max-w-full overflow-x-auto overflow-y-hidden py-3" aria-label="School setup sections">
      <div className="flex min-w-max gap-1 lg:min-w-0 lg:flex-wrap">
        {tabs.map((tab) => {
          const Icon = tab.icon as IconType;
          return (
          <Link
            key={tab.key}
            href={`/schools/${schoolId}/${tab.path}`}
            aria-current={active === tab.key ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-2 rounded-control px-3.5 py-2.5 text-sm transition-colors ${
              active === tab.key ? "bg-[var(--school-section-tab)] text-ink" : "text-muted hover:bg-surface-raised hover:text-ink"
            }`}
          >
            <Icon aria-hidden="true" className="text-lg" />
            {tab.label}
          </Link>
          );
        })}
      </div>
    </nav>
  );
}
