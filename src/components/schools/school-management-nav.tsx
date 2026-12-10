"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { OwnerNotifications } from "@/components/notifications/owner-notifications";
import type { SchoolInvoice } from "@/lib/billing/school-invoices";
import { MdApproval, MdChevronRight, MdDashboard, MdExpandLess, MdExpandMore, MdFamilyRestroom, MdGroups, MdManageAccounts, MdNotificationsNone, MdReceiptLong, MdSchool, MdSearch, MdSettings } from "react-icons/md";
import { HeaderLessonFinder } from "@/components/scheduling/header-lesson-finder";
import type { LessonCreationOptions } from "@/components/scheduling/lesson-creation-dialog";
import { PrepareInvoiceLauncher, type InvoicePayerChoice } from "@/components/billing/prepare-invoice-launcher";
import { HoldToConfirm } from "@/components/ui/hold-to-confirm";
import { lockFamilyBillingPeriod, sendBillingApprovalEmail } from "@/app/schools/[schoolId]/families/[billingAccountId]/actions";
import { InvoiceWorkspaceList } from "@/components/billing/invoice-workspace-list";
import { payerReviewReasonLabel } from "@/lib/billing/approval-review";
import { AddFamilyDialog } from "@/components/families/add-family-dialog";
import type { AddFamilyState } from "@/app/schools/[schoolId]/families/actions";

type RecentApproval = { id: string; kind: "schedule_proposal" | "lesson_change_request"; status: string; teacherId: string; studentId: string; teacher: string; student: string; detail: string };

type DirectoryItem = { id: string; label: string };
type InvoiceSendProgress = "waiting" | "sending" | "sent" | "failed";
type ExistingPayer = { id: string; label: string; firstName: string; lastName: string; email: string };

export function SchoolManagementNav({ schoolId, timeZone, lessonCreationOptions, studentIdsByFamily = {}, invoicePayers = [], addFamilyAction, existingPayers = [], unconnectedStudents = [], capabilities, approvalCount = 0, recentApprovals = [], finishedApprovals = [], invoiceCount = 0, recentInvoices = [], students = [], families = [], staff = [] }: { schoolId: string; timeZone: string; lessonCreationOptions?: LessonCreationOptions; studentIdsByFamily?: Record<string, string[]>; invoicePayers?: InvoicePayerChoice[]; addFamilyAction?: (state: AddFamilyState, formData: FormData) => Promise<AddFamilyState>; existingPayers?: ExistingPayer[]; unconnectedStudents?: DirectoryItem[]; capabilities: string[]; approvalCount?: number; recentApprovals?: RecentApproval[]; finishedApprovals?: RecentApproval[]; invoiceCount?: number; recentInvoices?: SchoolInvoice[]; students?: DirectoryItem[]; families?: DirectoryItem[]; staff?: DirectoryItem[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const [approvalsOpen, setApprovalsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [approvalView, setApprovalView] = useState<"pending" | "finished">("pending");
  const [invoicesOpen, setInvoicesOpen] = useState(false);
  const [directoryOpen, setDirectoryOpen] = useState<"students" | "families" | "staff" | null>(null);
  const [directoryTop, setDirectoryTop] = useState(0);
  const [invoiceTop, setInvoiceTop] = useState(0);
  const [approvalTop, setApprovalTop] = useState(0);
  const [directorySearch, setDirectorySearch] = useState("");
  const [invoiceSelection, setInvoiceSelection] = useState<string[]>([]);
  const [invoiceMessage, setInvoiceMessage] = useState("");
  const [invoiceSendProgress, setInvoiceSendProgress] = useState<Record<string, InvoiceSendProgress>>({});
  const [invoiceActionPending, startInvoiceAction] = useTransition();
  const [notificationInvoiceId, setNotificationInvoiceId] = useState<string | null>(null);
  const approvalsRef = useRef<HTMLDivElement>(null);
  const invoicesRef = useRef<HTMLDivElement>(null);
  const directoryRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!moreOpen) return;
    const body = document.body;
    const root = document.documentElement;
    const scrollY = window.scrollY;
    const previous = {
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyWidth: body.style.width,
      rootOverflow: root.style.overflow,
    };
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.width = "100%";
    root.style.overflow = "hidden";
    return () => {
      body.style.overflow = previous.bodyOverflow;
      body.style.position = previous.bodyPosition;
      body.style.top = previous.bodyTop;
      body.style.width = previous.bodyWidth;
      root.style.overflow = previous.rootOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [moreOpen]);
  useEffect(() => {
    const close = () => setApprovalsOpen(false);
    window.addEventListener("common-time:open-notifications", close);
    window.addEventListener("common-time:open-invoices", close);
    window.addEventListener("common-time:open-lesson-drawer", close);
    window.addEventListener("common-time:open-directory", close);
    return () => { window.removeEventListener("common-time:open-notifications", close); window.removeEventListener("common-time:open-invoices", close); window.removeEventListener("common-time:open-lesson-drawer", close); window.removeEventListener("common-time:open-directory", close); };
  }, []);
  useEffect(() => {
    const openInvoice = (event: Event) => {
      const invoiceId = (event as CustomEvent<{ invoiceId?: string }>).detail?.invoiceId;
      if (!invoiceId || !recentInvoices.some((invoice) => invoice.id === invoiceId)) return;
      setInvoicesOpen(false);
      setNotificationInvoiceId(invoiceId);
    };
    window.addEventListener("common-time:open-invoice-workspace", openInvoice);
    return () => window.removeEventListener("common-time:open-invoice-workspace", openInvoice);
  }, [recentInvoices]);
  useEffect(() => {
    if (!approvalsOpen && !invoicesOpen && !directoryOpen) return;
    const dismiss = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (approvalsRef.current?.contains(event.target) || invoicesRef.current?.contains(event.target) || directoryRef.current?.contains(event.target)) return;
      setApprovalsOpen(false);
      setInvoicesOpen(false);
      setDirectoryOpen(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setApprovalsOpen(false);
        setInvoicesOpen(false);
        setDirectoryOpen(null);
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [approvalsOpen, invoicesOpen, directoryOpen]);
  useEffect(() => {
    const close = () => setInvoicesOpen(false);
    window.addEventListener("common-time:open-notifications", close);
    window.addEventListener("common-time:open-approvals", close);
    window.addEventListener("common-time:open-lesson-drawer", close);
    window.addEventListener("common-time:open-directory", close);
    return () => { window.removeEventListener("common-time:open-notifications", close); window.removeEventListener("common-time:open-approvals", close); window.removeEventListener("common-time:open-lesson-drawer", close); window.removeEventListener("common-time:open-directory", close); };
  }, []);
  const base = `/schools/${schoolId}`;
  const can = (capability: string) => capabilities.includes(capability);
  const dashboardHref = can("school.workspace.view") ? base : `${base}/teacher`;
  const selectedInvoices = recentInvoices.filter((invoice) => invoiceSelection.includes(invoice.id));
  const selectedToLock = selectedInvoices.filter((invoice) => invoice.status === "draft" || invoice.status === "review");
  const selectedToSend = selectedInvoices.filter((invoice) => invoice.status === "locked");
  const lockableInvoices = recentInvoices.filter((invoice) => invoice.status === "draft" || invoice.status === "review");
  const sendableInvoices = recentInvoices.filter((invoice) => invoice.status === "locked");
  const visibleApprovals = approvalView === "pending" ? recentApprovals : finishedApprovals;

  async function lockInvoices(invoices: SchoolInvoice[]) {
    const results = [];
    for (const invoice of invoices) results.push(await lockFamilyBillingPeriod(schoolId, invoice.billingAccountId, invoice.id));
    const failures = results.filter((result) => !result.ok);
    if (!failures.length) { setInvoiceSelection([]); setInvoiceMessage(`${invoices.length} invoice${invoices.length === 1 ? "" : "s"} locked and ready to send.`); router.refresh(); return { ok: true, message: "Invoices locked." }; }
    setInvoiceMessage(`${invoices.length - failures.length} locked; ${failures.length} could not be locked. Refresh and review those invoices.`);
    router.refresh();
    return { ok: false, message: failures[0].message };
  }

  async function sendInvoices(invoices: SchoolInvoice[]) {
    setInvoiceMessage("");
    setInvoiceSendProgress(Object.fromEntries(invoices.map((invoice) => [invoice.id, "waiting"])));
    const results = [];
    for (const invoice of invoices) {
      setInvoiceSendProgress((current) => ({ ...current, [invoice.id]: "sending" }));
      const result = await sendBillingApprovalEmail(schoolId, invoice.billingAccountId, invoice.id, { ok: false, message: "" });
      results.push(result);
      setInvoiceSendProgress((current) => ({ ...current, [invoice.id]: result.ok ? "sent" : "failed" }));
    }
    const failures = results.filter((result) => !result.ok);
    if (!failures.length) { setInvoiceSelection([]); setInvoiceMessage(`${invoices.length} approval request${invoices.length === 1 ? "" : "s"} sent.`); return { ok: true, message: "Approval requests sent." }; }
    setInvoiceMessage(`${invoices.length - failures.length} sent; ${failures.length} could not be sent. Review the payer email or invoice state.`);
    return { ok: false, message: failures[0].message };
  }
  const items = !can("school.workspace.view")
    ? [{ label: "My schedule", href: dashboardHref, active: pathname.startsWith(dashboardHref), icon: MdDashboard }]
    : [
        { label: "Dashboard", href: dashboardHref, active: pathname === dashboardHref, icon: MdDashboard },
        { label: "Students", href: `${base}/students`, active: pathname.startsWith(`${base}/students`), directory: "students" as const, icon: MdSchool },
        { label: "Families", href: `${base}/families`, active: pathname.startsWith(`${base}/families`), directory: "families" as const, icon: MdFamilyRestroom },
        ...(can("school.staff.directory_manage") ? [{ label: "Staff", href: `${base}/staff`, active: pathname.startsWith(`${base}/staff`), directory: "staff" as const, icon: MdGroups }] : []),
      ];
  const secondaryMobileItem = pathname.startsWith(`${base}/invoices`) || pathname.startsWith(`${base}/payments`)
    ? { label: "Billing", icon: MdReceiptLong }
    : pathname.startsWith(`${base}/approvals`)
      ? { label: "Approvals", icon: MdApproval }
      : pathname.startsWith(`${base}/notifications`) || pathname.startsWith(`${base}/notification-settings`)
        ? { label: "Notifications", icon: MdNotificationsNone }
        : pathname.startsWith(`${base}/onboarding`)
          ? { label: "Setup guide", icon: MdSettings }
          : pathname !== base && pathname !== `${base}/teacher`
            ? { label: "School settings", icon: MdSettings }
            : null;
  const currentMobileItem = items.find((item) => item.active) ?? secondaryMobileItem ?? items[0];
  const CurrentMobileIcon = currentMobileItem?.icon ?? MdDashboard;

  return (
    <nav className="flex flex-col py-3 sm:py-3" aria-label="School management">
      {moreOpen ? <button type="button" aria-label="Close school menu" onClick={()=>setMoreOpen(false)} className="fixed inset-0 z-[60] bg-ink/35 sm:hidden" /> : null}
      <div onClickCapture={()=>setMoreOpen(false)} className={`ct-line-top fixed bottom-0 left-0 right-0 z-[70] overflow-visible rounded-t-card border border-b-0 border-line bg-surface-raised shadow-2xl transition-transform duration-300 ease-out sm:visible sm:static sm:order-2 sm:mt-3 sm:grid sm:!translate-y-0 sm:gap-1 sm:border-0 sm:bg-transparent sm:pt-4 sm:shadow-none ${moreOpen?"visible translate-y-0 pointer-events-auto":"invisible translate-y-full pointer-events-none sm:pointer-events-auto"}`}>
        <button type="button" aria-label="Close school menu" onClick={()=>setMoreOpen(false)} className="mobile-drawer-tab absolute -top-10 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-t-card border border-b-0 border-line bg-surface-raised px-5 py-2 text-muted sm:hidden"><CurrentMobileIcon aria-hidden="true" className="text-xl"/><MdExpandMore aria-hidden="true" className="text-lg"/></button>
        <div className="max-h-[85dvh] overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-7 sm:contents">
        <div className="mb-5 grid grid-cols-2 gap-2 sm:hidden">{items.map((item)=>{const Icon=item.icon;return <Link key={item.href} href={item.href} aria-current={item.active?"page":undefined} className={`flex items-center gap-3 rounded-control border px-3 py-3 text-sm ${item.active?"border-brand bg-brand/10 text-brand":"border-line text-ink hover:bg-brand/10"}`}><Icon aria-hidden="true" className="text-xl"/>{item.label}</Link>})}{can("school.setup.manage")?<Link href={`${base}/setup`} className="flex min-w-0 items-center gap-2 whitespace-nowrap rounded-control border border-line px-2 py-3 text-[clamp(0.7rem,3.1vw,0.875rem)] tracking-tight text-ink hover:bg-brand/10"><MdSettings aria-hidden="true" className="shrink-0 text-xl text-brand"/><span className="min-w-0">School settings</span></Link>:null}<Link href="/profile#profile-info" className="flex min-w-0 items-center gap-2 whitespace-nowrap rounded-control border border-line px-2 py-3 text-[clamp(0.7rem,3.1vw,0.875rem)] tracking-tight text-ink hover:bg-brand/10"><MdManageAccounts aria-hidden="true" className="shrink-0 text-xl text-brand"/><span className="min-w-0">Account settings</span></Link></div>
        <div className="mb-5 grid grid-cols-3 gap-2 sm:hidden">
          {can("school.billing.manage") ? <Link href={`${base}/invoices`} className="flex min-w-0 flex-col items-center gap-1.5 rounded-control border border-line px-2 py-3 text-xs text-ink hover:bg-brand/10"><MdReceiptLong aria-hidden="true" className="text-xl text-brand"/><span>Invoices{invoiceCount ? ` · ${invoiceCount}` : ""}</span></Link> : null}
          {can("school.approvals.review") ? <Link href={`${base}/approvals`} className="flex min-w-0 flex-col items-center gap-1.5 rounded-control border border-line px-2 py-3 text-xs text-ink hover:bg-brand/10"><MdApproval aria-hidden="true" className="text-xl text-brand"/><span>Approvals{approvalCount ? ` · ${approvalCount}` : ""}</span></Link> : null}
          <Link href={`${base}/notifications`} className="flex min-w-0 flex-col items-center gap-1.5 rounded-control border border-line px-2 py-3 text-xs text-ink hover:bg-brand/10"><MdNotificationsNone aria-hidden="true" className="text-xl text-brand"/><span>Notifications</span></Link>
        </div>
        <div className="grid gap-1 border-t border-line pt-4 [&>button]:min-h-11 [&>button]:justify-center [&>button]:whitespace-nowrap [&>button]:rounded-control [&>button]:px-3 sm:border-0 sm:pt-0 sm:[&>button]:min-h-10 sm:[&>button]:w-full sm:[&>button]:justify-start sm:[&>button]:px-3 sm:[&>button]:py-2 sm:[&>button]:!text-ink sm:[&>button]:hover:!text-brand">
        {can("school.lessons.manage") && lessonCreationOptions ? <HeaderLessonFinder schoolId={schoolId} timeZone={timeZone} options={lessonCreationOptions} studentIdsByFamily={studentIdsByFamily} /> : null}
        {can("school.billing.manage") ? <PrepareInvoiceLauncher schoolId={schoolId} payers={invoicePayers} variant="nav" /> : null}
        {addFamilyAction ? <AddFamilyDialog action={addFamilyAction} triggerLabel="Add student" largeKind="student" triggerVariant="nav" existingPayers={existingPayers} unconnectedStudents={unconnectedStudents} /> : null}
        {addFamilyAction ? <AddFamilyDialog action={addFamilyAction} triggerLabel="Add payer" largeKind="payer" triggerVariant="nav" existingPayers={existingPayers} unconnectedStudents={unconnectedStudents} /> : null}
        </div>
        </div>
      </div>
      <div className="order-1 grid items-start gap-y-3 pb-1 sm:order-1 sm:mt-0 sm:gap-2 sm:pb-1">
      <div className="order-2 hidden min-w-0 items-center justify-center gap-2 sm:order-1 sm:flex sm:w-full sm:flex-col sm:items-stretch sm:justify-start sm:gap-2">
      {items.map((item) => {
        const Icon = item.icon;
        const directory = "directory" in item ? item.directory : null;
        if (!directory) return <Link key={item.href} href={item.href} aria-label={item.label} title={item.label} aria-current={item.active ? "page" : undefined} className={`inline-flex min-h-11 items-center justify-center px-3 py-1.5 text-sm transition-colors sm:min-h-10 sm:justify-start ${item.active ? "bg-[var(--school-section-tab)] text-ink" : "text-muted hover:bg-surface-raised hover:text-ink"}`}><Icon aria-hidden="true" className="text-xl sm:mr-2 sm:text-lg" /><span className="hidden sm:inline">{item.label}</span></Link>;
        const open = directoryOpen === directory;
        const choices = directory === "students" ? students : directory === "families" ? families : staff;
        const filtered = choices.filter((choice) => choice.label.toLocaleLowerCase().includes(directorySearch.trim().toLocaleLowerCase()));
        return <div key={item.href} ref={open ? directoryRef : undefined} className={`relative z-40 flex min-h-11 w-full items-center transition-colors sm:min-h-10 ${item.active ? "bg-[var(--school-section-tab)] text-ink" : "text-muted hover:bg-surface-raised hover:text-ink"}`} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDirectoryOpen(null); }}>
          <Link href={item.href} aria-label={item.label} title={item.label} aria-current={item.active ? "page" : undefined} className="inline-flex min-w-0 flex-1 items-center py-2 pl-3 text-sm"><Icon aria-hidden="true" className="text-xl sm:mr-2 sm:text-lg" /><span className="hidden sm:inline">{item.label}</span></Link>
          <button type="button" aria-label={`Browse ${item.label.toLowerCase()}`} aria-expanded={open} onClick={(event) => { setDirectorySearch(""); const rect=event.currentTarget.parentElement!.getBoundingClientRect(); setDirectoryTop(window.innerWidth >= 640 ? Math.max(8,Math.min(rect.top,window.innerHeight-360)) : rect.bottom + 6); setDirectoryOpen(open ? null : directory); if (!open) window.dispatchEvent(new Event("common-time:open-directory")); }} className="grid min-h-7 min-w-10 place-items-center text-current" title={`Browse ${item.label.toLowerCase()}`}><MdChevronRight aria-hidden="true" className={`text-xl transition ${open ? "rotate-90" : ""}`} /></button>
          {open ? <div style={{top:directoryTop}} className="fixed left-2 right-2 z-[80] max-h-[calc(100dvh-1rem)] overflow-y-auto overscroll-contain pt-1 sm:left-72 sm:right-auto sm:ml-2 sm:w-[min(18rem,calc(100vw-20rem))]"><div className="rounded-card border border-brand/25 bg-surface-raised p-2 shadow-2xl">
            <label className="flex items-center gap-2 border-b border-line px-2"><MdSearch aria-hidden="true" className="shrink-0 text-muted" /><span className="sr-only">Search {item.label.toLowerCase()}</span><input autoFocus={false} value={directorySearch} onChange={(event) => setDirectorySearch(event.target.value)} placeholder={`Quick search ${item.label.toLowerCase()}…`} className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none placeholder:text-muted" /></label>
            <div className="mt-1 max-h-60 overflow-y-auto overscroll-contain">{filtered.length ? filtered.map((choice) => <Link key={choice.id} href={`${item.href}/${choice.id}`} onClick={() => setDirectoryOpen(null)} className="block rounded-control px-3 py-2 text-sm transition hover:bg-brand/15 hover:text-brand">{choice.label}</Link>) : <p className="px-3 py-4 text-sm text-muted">No matches.</p>}</div>
            <Link href={item.href} onClick={() => setDirectoryOpen(null)} className="mt-1 block border-t border-line px-3 pt-2.5 pb-1 text-xs text-brand">View all {item.label.toLowerCase()} →</Link>
          </div></div> : null}
        </div>;
      })}
      </div>
      <div className="order-1 hidden w-full grid-cols-3 items-start gap-2 sm:order-2 sm:flex sm:w-full sm:flex-col sm:gap-2">
        {can("school.billing.manage") ? <div ref={invoicesRef} className="relative z-30 w-full">
          <div className="flex h-10 w-full items-stretch justify-center text-ink transition hover:bg-surface-raised"><Link href={`${base}/invoices`} aria-label="Invoices" title="Invoices" aria-current={pathname.startsWith(`${base}/invoices`) ? "page" : undefined} className="inline-flex min-w-0 flex-1 items-center justify-center px-2 text-sm sm:justify-start sm:px-3"><MdReceiptLong aria-hidden="true" className="text-xl text-brand sm:mr-2 sm:text-lg" /><span className="hidden sm:inline">Invoices</span>{invoiceCount ? <span className="ml-1.5 inline-grid min-w-5 place-items-center rounded-full bg-brand px-1 text-xs text-canvas sm:ml-auto" aria-label={`${invoiceCount} open invoices`}>{invoiceCount}</span> : null}</Link><button type="button" aria-label="Open invoice queue" aria-expanded={invoicesOpen} title="Open invoice queue" onClick={(event) => { const rect=event.currentTarget.parentElement!.getBoundingClientRect(); setInvoiceTop(window.innerWidth >= 640 ? Math.max(8,Math.min(rect.top,window.innerHeight-600)) : rect.bottom + 6); setInvoicesOpen((value) => { if (!value) window.dispatchEvent(new Event("common-time:open-invoices")); return !value; }); }} className="grid min-w-10 place-items-center text-brand"><MdChevronRight aria-hidden="true" className={`text-xl transition ${invoicesOpen ? "rotate-90" : ""}`} /></button></div>
          {invoicesOpen ? <div style={{top:invoiceTop}} className="ui-card fixed left-2 right-2 z-[80] max-h-[calc(100dvh-1rem)] overflow-y-auto overscroll-contain p-4 sm:left-72 sm:right-auto sm:ml-2 sm:w-[min(32rem,calc(100vw-20rem))]">
            <div className="flex items-center justify-between"><div><p className="font-display text-2xl">Invoice queue</p><p className="mt-1 text-xs text-muted">Review, lock, then send for approval.</p></div><button type="button" onClick={() => setInvoicesOpen(false)} className="text-sm text-muted hover:text-ink">Close</button></div>
            {recentInvoices.length ? <>
              <div className="mt-4 flex flex-wrap gap-2 border-y border-line py-3">
                <button type="button" disabled={!lockableInvoices.length} onClick={() => setInvoiceSelection(lockableInvoices.map((invoice) => invoice.id))} className="rounded-control border border-line px-3 py-1.5 text-xs text-brand disabled:opacity-40">Select all needing lock ({lockableInvoices.length})</button>
                <button type="button" disabled={!sendableInvoices.length} onClick={() => setInvoiceSelection(sendableInvoices.map((invoice) => invoice.id))} className="rounded-control border border-line px-3 py-1.5 text-xs text-brand disabled:opacity-40">Select all ready to send ({sendableInvoices.length})</button>
                {invoiceSelection.length ? <button type="button" onClick={() => setInvoiceSelection([])} className="px-2 text-xs text-muted">Clear</button> : null}
              </div>
              <div className="max-h-80 overflow-y-auto py-2">{recentInvoices.map((invoice) => {
                const actionable = ["draft", "review", "locked"].includes(invoice.status);
                const sendProgress = invoiceSendProgress[invoice.id];
                const sentBack = Boolean(invoice.payerReviewReason || invoice.payerReviewNote);
                const queueStatusClass = sentBack ? "border-danger/60 bg-danger/10 text-danger" : invoice.status === "paid" ? "border-brand/50 bg-brand text-canvas" : invoice.status === "draft" || invoice.status === "review" ? "border-ink/25 bg-ink/10 text-ink" : invoice.status === "locked" ? "border-brand/40 bg-brand/15 text-brand" : "border-line bg-surface text-muted";
                return <div key={invoice.id} className="grid grid-cols-[auto_1fr_auto] items-start gap-3 rounded-control px-2 py-3 hover:bg-brand/10">
                  <input type="checkbox" aria-label={`Select ${invoice.familyName} ${invoice.label}`} disabled={!actionable || invoiceActionPending || Boolean(sendProgress)} checked={invoiceSelection.includes(invoice.id)} onChange={(event) => setInvoiceSelection((current) => event.target.checked ? [...current, invoice.id] : current.filter((id) => id !== invoice.id))} className="mt-1 size-4 accent-current" />
                  <button type="button" onClick={() => { setInvoicesOpen(false); setNotificationInvoiceId(invoice.id); }} className="text-left"><p className="text-sm">{invoice.familyName}</p><p className="mt-1 text-xs text-muted">{invoice.label} · {invoice.lineCount} lines</p><span className={`mt-2 inline-flex rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.07em] ${queueStatusClass}`}>{sentBack ? "Sent back for review" : invoice.status === "draft" || invoice.status === "review" ? "Not locked" : invoice.status === "locked" ? "Locked · approval not sent" : invoice.statusLabel}</span>{sentBack ? <span className="mt-2 block rounded-control bg-danger/10 p-2 text-xs leading-5 text-ink"><span className="font-medium text-danger">Payer’s request:</span> {payerReviewReasonLabel(invoice.payerReviewReason)}{invoice.payerReviewNote ? ` “${invoice.payerReviewNote}”` : ""}</span> : null}</button>
                  <div className="text-right"><p className="text-sm">{new Intl.NumberFormat("en-US", { style: "currency", currency: invoice.currency }).format(invoice.amountDueCents / 100)}</p>{sendProgress ? <p role="status" className={`mt-2 text-xs font-medium ${sendProgress === "failed" ? "text-danger" : sendProgress === "sent" ? "text-brand" : "text-muted"}`}>{sendProgress === "waiting" ? "Waiting…" : sendProgress === "sending" ? "Sending…" : sendProgress === "sent" ? "Sent" : "Failed"}</p> : invoice.status === "draft" || invoice.status === "review" ? <button type="button" disabled={invoiceActionPending} onClick={() => setInvoiceSelection([invoice.id])} className="mt-2 text-xs text-brand disabled:opacity-40">Select to lock</button> : invoice.status === "locked" ? <button type="button" disabled={invoiceActionPending} onClick={() => startInvoiceAction(async () => { const result = await sendInvoices([invoice]); setInvoiceMessage(result.message); })} className="mt-2 text-xs text-brand disabled:opacity-40">Send approval</button> : null}</div>
                </div>;
              })}</div>
              {selectedToLock.length ? <div className="mt-3"><p className="mb-2 text-xs text-muted">Lock {selectedToLock.length} selected invoice{selectedToLock.length === 1 ? "" : "s"} totaling {new Intl.NumberFormat("en-US", { style: "currency", currency: selectedToLock[0].currency }).format(selectedToLock.reduce((sum, invoice) => sum + invoice.amountDueCents, 0) / 100)}.</p><HoldToConfirm compact action={() => lockInvoices(selectedToLock)} idleLabel="Hold to bulk lock selected invoices" holdingLabel="Keep holding to freeze these totals…" /></div> : null}
              {selectedToSend.length ? <div className="mt-3"><p className="mb-2 text-xs text-muted">Send {selectedToSend.length} separate payer approval email{selectedToSend.length === 1 ? "" : "s"}.</p><HoldToConfirm compact action={() => sendInvoices(selectedToSend)} idleLabel="Hold to send selected approvals" holdingLabel="Keep holding to send these emails…" /></div> : null}
              {invoiceMessage ? <p role="status" className="mt-3 border-l-2 border-brand pl-3 text-xs leading-5">{invoiceMessage}</p> : null}
            </> : <p className="py-5 text-sm text-muted">No invoices have been prepared.</p>}
            <Link href={`${base}/invoices`} onClick={() => setInvoicesOpen(false)} className="mt-3 block border-t border-line pt-3 text-xs text-brand">View all invoices →</Link>
          </div> : null}
        </div> : null}
        {can("school.approvals.review") ? <div ref={approvalsRef} className="sidebar-approval-control relative z-30 w-full">
          <div className="flex h-10 w-full items-stretch justify-center text-ink transition hover:bg-surface-raised"><Link href={`${base}/approvals`} aria-label="Approvals" title="Approvals" aria-current={pathname.startsWith(`${base}/approvals`) ? "page" : undefined} className="inline-flex min-w-0 flex-1 items-center justify-center px-2 text-sm sm:justify-start sm:px-3"><MdApproval aria-hidden="true" className="text-xl text-brand sm:mr-2 sm:text-lg" /><span className="hidden sm:inline">Approvals</span>{approvalCount ? <span className="ml-1.5 inline-grid min-w-5 place-items-center rounded-full bg-brand px-1 text-xs text-canvas sm:ml-auto" aria-label={`${approvalCount} pending approvals`}>{approvalCount}</span> : null}</Link><button type="button" aria-label="Open approvals queue" aria-expanded={approvalsOpen} title="Open approvals queue" onClick={(event) => { const rect=event.currentTarget.parentElement!.getBoundingClientRect(); setApprovalTop(window.innerWidth >= 640 ? Math.max(8, Math.min(rect.top, window.innerHeight - 360)) : rect.bottom + 6); setApprovalsOpen((value) => { if (!value) window.dispatchEvent(new Event("common-time:open-approvals")); return !value; }); }} className="grid min-w-10 place-items-center text-brand"><MdChevronRight aria-hidden="true" className={`text-xl transition ${approvalsOpen ? "rotate-90" : ""}`} /></button></div>
          {approvalsOpen ? <div style={{top:approvalTop}} className="ui-card fixed left-2 right-2 z-50 max-h-[calc(100dvh-1rem)] overflow-y-auto overscroll-contain p-4 sm:left-72 sm:right-auto sm:ml-2 sm:min-h-[min(22rem,calc(100dvh-1rem))] sm:w-[min(24rem,calc(100vw-20rem))]"><div className="flex items-center justify-between"><p className="font-display text-2xl">Approvals</p><button type="button" onClick={() => setApprovalsOpen(false)} className="text-sm text-muted hover:text-ink">Close</button></div><div className="mt-3 flex rounded-control bg-surface p-1 text-xs"><button type="button" onClick={() => setApprovalView("pending")} className={`flex-1 rounded-control px-3 py-2 ${approvalView === "pending" ? "bg-surface-raised text-ink shadow-sm" : "text-muted hover:text-ink"}`}>Needs decision{approvalCount ? ` (${approvalCount})` : ""}</button><button type="button" onClick={() => setApprovalView("finished")} className={`flex-1 rounded-control px-3 py-2 ${approvalView === "finished" ? "bg-surface-raised text-ink shadow-sm" : "text-muted hover:text-ink"}`}>Finished</button></div><div className="mt-3">{visibleApprovals.length ? visibleApprovals.map((item) => <article key={`${item.kind}-${item.id}`} className="rounded-control px-3 py-3 hover:bg-brand/10"><div className="flex items-start justify-between gap-3"><p className="text-sm"><Link href={`${base}/staff/${item.teacherId}`} onClick={() => setApprovalsOpen(false)} className="hover:text-brand">{item.teacher}</Link> → <Link href={`${base}/students/${item.studentId}`} onClick={() => setApprovalsOpen(false)} className="hover:text-brand">{item.student}</Link></p>{approvalView === "finished" ? <span className="rounded-full bg-ink/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink">{item.status}</span> : null}</div><Link href={`${base}/approvals?${approvalView === "finished" ? "view=history&" : ""}${item.kind === "schedule_proposal" ? "proposal" : "request"}=${item.id}`} onClick={() => setApprovalsOpen(false)} className="mt-1 block text-xs text-muted hover:text-brand">{item.detail} →</Link></article>) : <p className="py-5 text-sm text-muted">{approvalView === "pending" ? "No approvals need a decision." : "No finished approvals yet."}</p>}</div></div> : null}
        </div> : null}
        <OwnerNotifications schoolId={schoolId} embedded />
      </div>
      </div>
      {!moreOpen?<button type="button" aria-label={`Open school menu. Current section: ${currentMobileItem?.label??"School"}`} aria-expanded="false" onClick={()=>setMoreOpen(true)} className="mobile-drawer-tab fixed bottom-0 left-1/2 z-[75] flex -translate-x-1/2 items-center gap-1 rounded-t-card border border-b-0 border-line bg-surface-raised/95 px-5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 text-ink shadow-[0_-8px_24px_rgba(0,0,0,0.1)] backdrop-blur sm:hidden"><CurrentMobileIcon aria-hidden="true" className="text-xl"/><MdExpandLess aria-hidden="true" className="text-lg text-brand"/></button>:null}
      {notificationInvoiceId ? <InvoiceWorkspaceList schoolId={schoolId} invoices={recentInvoices} compact autoOpenId={notificationInvoiceId} hideList onClose={() => setNotificationInvoiceId(null)} /> : null}
    </nav>
  );
}
