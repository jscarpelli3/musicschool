"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AddFamilyDialog } from "@/components/families/add-family-dialog";
import type { AddFamilyState } from "@/app/schools/[schoolId]/families/actions";
import type { StudentRosterRow } from "./student-roster-table";
import { LessonStatusStrip } from "./lesson-status-strip";
import { MdPersonOutline, MdSchedule, MdSearch } from "react-icons/md";
import { PageHeading } from "@/components/ui/page-heading";

export function StudentDirectory({ rows, monthLabel, addFamilyAction }: {
  rows: StudentRosterRow[];
  monthLabel: string;
  addFamilyAction?: (state: AddFamilyState, formData: FormData) => Promise<AddFamilyState>;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const filteredRows = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return rows;
    return rows.filter((row) => [row.student, row.family, row.teacher]
      .some((value) => value.toLocaleLowerCase().includes(query)));
  }, [rows, search]);

  return <section aria-labelledby="student-directory-heading">
    <header className="flex flex-wrap items-end justify-between gap-6 pb-4">
      <PageHeading kind="students" id="student-directory-heading" title="Students." description="Open a student record to see their family, lesson calendar, teachers, and recent activity." meta={`${rows.length} students`} />
      {addFamilyAction ? <AddFamilyDialog action={addFamilyAction} triggerLabel="Add student +" /> : null}
    </header>
    <label className="mt-8 block max-w-xl text-xs font-medium uppercase tracking-[0.14em] text-muted">
      Search students
      <span className="mt-2 flex items-center gap-2 rounded-control border border-line bg-surface px-3 focus-within:border-brand">
        <MdSearch aria-hidden="true" className="shrink-0 text-lg" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Student, family, or teacher" className="min-w-0 flex-1 bg-transparent py-3 text-sm normal-case tracking-normal text-foreground outline-none placeholder:text-muted" />
      </span>
    </label>
    <div className="mt-8 grid gap-4 sm:grid-cols-2">
      {filteredRows.map((row) => {
        const studentHref = `/schools/${row.schoolId}/students/${row.id}`;
        return <article key={row.id} onClick={(event) => {
          if ((event.target as HTMLElement).closest("a, button, input, select, textarea")) return;
          router.push(studentHref);
        }} className="ui-card relative cursor-pointer overflow-hidden border border-line p-5 transition hover:-translate-y-px hover:border-brand/60 sm:p-6">
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-brand" />
        <div className="flex items-start justify-between gap-5"><div className="flex min-w-0 items-start gap-3"><span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand/10 text-xl text-brand"><MdPersonOutline /></span><div><h2 className="font-display text-2xl"><Link href={studentHref} className="hover:text-brand">{row.student}</Link></h2><p className="mt-1 text-xs text-muted">Family</p><p className="mt-0.5 text-sm">{row.billingAccountId ? <Link href={`/schools/${row.schoolId}/families/${row.billingAccountId}`} className="inline-flex min-h-7 items-center gap-1 font-medium text-brand underline decoration-brand/50 underline-offset-4 transition hover:text-brand-hover">{row.family}<span aria-hidden>→</span></Link> : row.family}</p></div></div><Link href={studentHref} aria-label={`Open ${row.student}`} className="text-brand">→</Link></div>
        <dl className="mt-6 grid gap-x-6 gap-y-4 border-y border-line py-4 text-sm sm:grid-cols-2"><div><dt className="flex items-center gap-1.5 text-xs text-muted"><MdSchedule aria-hidden="true" />Regular time</dt><dd className="mt-1">{row.day === "—" ? "Not scheduled" : `${row.day} · ${row.time}`}</dd></div><div><dt className="text-xs text-muted">Teacher</dt><dd className="mt-1">{row.teacherId ? <Link href={`/schools/${row.schoolId}/staff/${row.teacherId}`} className="hover:text-brand">{row.teacher}</Link> : row.teacher}</dd></div></dl>
        <div className="mt-5"><p className="mb-2 text-[0.68rem] font-medium uppercase tracking-[0.14em] text-muted">This month · {monthLabel}</p><LessonStatusStrip schoolId={row.schoolId} lessons={row.lessons} monthLabel={monthLabel} /></div>
      </article>;
      })}
      {!rows.length ? <p className="ui-card p-6 text-sm text-muted sm:col-span-2">No student records have been created.</p> : null}
      {rows.length && !filteredRows.length ? <p className="ui-card p-6 text-sm text-muted sm:col-span-2">No students match “{search.trim()}”.</p> : null}
    </div>
  </section>;
}
