"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { MdAutorenew, MdCreditCardOff, MdGroup, MdReceiptLong, MdSearch } from "react-icons/md";

export type FamilyDirectoryRow = {
  id: string;
  schoolId: string;
  name: string;
  status: string;
  contactName: string;
  contactDetail: string;
  studentCount: number;
  students: Array<{ id: string; name: string }>;
  hasPaymentMethod: boolean;
  autoChargeActive: boolean;
  invoice: null | { statusLabel: string; label: string; amountDue: string };
};

export function FamilyDirectory({ rows }: { rows: FamilyDirectoryRow[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return rows;
    return rows.filter((row) => [row.name, row.contactName, row.contactDetail, ...row.students.map((student) => student.name)].some((value) => value.toLocaleLowerCase().includes(query)));
  }, [rows, search]);

  return <>
    <label className="mt-8 block max-w-xl text-xs font-medium uppercase tracking-[0.14em] text-muted">
      Search families
      <span className="mt-2 flex items-center gap-2 rounded-control border border-line bg-surface px-3 focus-within:border-brand">
        <MdSearch aria-hidden="true" className="shrink-0 text-lg" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Family, payer, email, or phone" className="min-w-0 flex-1 bg-transparent py-3 text-sm normal-case tracking-normal text-foreground outline-none placeholder:text-muted" />
      </span>
    </label>
    <div className="mt-8 grid gap-4 sm:grid-cols-2">
      {filteredRows.map((row) => {
        const familyHref = `/schools/${row.schoolId}/families/${row.id}`;
        return <article key={row.id} onClick={(event) => {
          if ((event.target as HTMLElement).closest("a, button, input, select, textarea")) return;
          router.push(familyHref);
        }} className="ui-card relative cursor-pointer overflow-hidden border border-line p-5 transition hover:-translate-y-px hover:border-brand/60 sm:p-6">
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-brand" />
        <div className="flex items-start justify-between gap-5">
          <div className="flex min-w-0 items-start gap-3">
            <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand/10 text-xl text-brand"><MdGroup /></span>
            <div className="min-w-0"><h2 className="truncate font-display text-2xl"><Link href={familyHref} className="hover:text-brand">{row.name}</Link></h2><p className="mt-1 text-sm text-muted">{row.contactName}</p></div>
          </div>
          <Link href={familyHref} aria-label={`Open ${row.name}`} className="text-brand">→</Link>
        </div>
        <dl className="mt-6 grid gap-x-6 gap-y-4 border-y border-line py-4 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-muted">Contact</dt><dd className="mt-1 break-words">{row.contactDetail || "No contact detail"}</dd></div>
          <div><dt className="text-xs text-muted">Students</dt><dd className="mt-1 flex flex-wrap gap-x-2 gap-y-1">{row.students.length ? row.students.map((student) => <Link key={student.id} href={`/schools/${row.schoolId}/students/${student.id}`} className="font-medium text-brand underline decoration-brand/50 underline-offset-4 transition hover:text-brand-hover">{student.name}</Link>) : <span>No students</span>}</dd></div>
        </dl>
        <div className="mt-5 flex flex-wrap gap-2">
          {row.invoice ? <span className="inline-flex items-center gap-2 rounded-control border border-brand/40 bg-brand/10 px-3 py-2 text-xs text-brand"><MdReceiptLong aria-hidden className="shrink-0 text-lg" /><span><strong className="font-medium">{row.invoice.statusLabel}</strong><span className="text-muted"> · {row.invoice.label} · {row.invoice.amountDue} due</span></span></span> : <span className="text-xs text-muted">No current invoice</span>}
          {!row.hasPaymentMethod ? <span className="inline-flex items-center gap-2 rounded-control border border-danger/35 bg-danger/10 px-3 py-2 text-xs font-medium text-danger"><MdCreditCardOff aria-hidden className="text-lg" />No payment method</span> : null}
          {row.autoChargeActive ? <span className="inline-flex items-center gap-2 rounded-control border border-brand/40 bg-brand/10 px-3 py-2 text-xs font-medium text-brand"><MdAutorenew aria-hidden className="text-lg" />Automatic payment</span> : null}
        </div>
      </article>;
      })}
      {!rows.length ? <p className="ui-card p-6 text-sm text-muted sm:col-span-2">No family accounts have been created.</p> : null}
      {rows.length && !filteredRows.length ? <p className="ui-card p-6 text-sm text-muted sm:col-span-2">No families match “{search.trim()}”.</p> : null}
    </div>
  </>;
}
