"use client";

import { useRef, useState } from "react";
import { MdCheckCircle, MdDeleteOutline, MdDescription, MdUploadFile, MdWarningAmber } from "react-icons/md";
import { inspectMindbodyExport, mindbodyExportKinds, type MindbodyExportKind, type MindbodyInspection } from "@/lib/imports/mindbody-inspector";

type InspectedFile = { id: string; name: string; text: string; forcedKind: MindbodyExportKind | "auto"; inspection: MindbodyInspection };

const kindLabels: Record<MindbodyExportKind, string> = {
  clients: "Clients and contact details",
  staff: "Staff and teachers",
  services: "Services and session types",
  appointments: "Appointments and lessons",
  relationships: "Client relationships",
};

const fieldLabels: Record<string, string> = {
  sourceId: "Source ID", firstName: "First name", lastName: "Last name", preferredName: "Preferred name",
  email: "Email", phone: "Phone", birthDate: "Birth date", status: "Status", clientSourceId: "Client ID",
  relatedClientSourceId: "Related client ID", staffSourceId: "Staff ID", serviceSourceId: "Service ID",
  relationship: "Relationship", name: "Name", category: "Category", durationMinutes: "Duration",
  startAt: "Start", endAt: "End", location: "Location", room: "Room", notes: "Notes",
};

export function SmartTransferWorkspace() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<InspectedFile[]>([]);
  const [message, setMessage] = useState("");
  const [reading, setReading] = useState(false);

  async function inspectFiles(selected: FileList | null) {
    if (!selected?.length) return;
    setReading(true); setMessage("");
    const next: InspectedFile[] = [];
    for (const file of Array.from(selected)) {
      if (file.size > 10 * 1024 * 1024) { setMessage(`${file.name} is larger than 10 MB. Split it into smaller date ranges before continuing.`); continue; }
      if (!/\.(csv|tsv|txt)$/i.test(file.name)) { setMessage(`${file.name} is not a delimited text file. Save the spreadsheet as CSV, then try again.`); continue; }
      const text = await file.text();
      next.push({ id: crypto.randomUUID(), name: file.name, text, forcedKind: "auto", inspection: inspectMindbodyExport(text) });
    }
    setFiles((current) => [...current, ...next]);
    setReading(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  function changeKind(id: string, forcedKind: MindbodyExportKind | "auto") {
    setFiles((current) => current.map((file) => file.id === id ? { ...file, forcedKind, inspection: inspectMindbodyExport(file.text, forcedKind === "auto" ? undefined : forcedKind) } : file));
  }

  const errorCount = files.reduce((count, file) => count + file.inspection.issues.filter((issue) => issue.severity === "error").length, 0);
  const totalRows = files.reduce((count, file) => count + file.inspection.rowCount, 0);
  return <div className="mt-7 grid gap-6">
    <section className="ui-card overflow-hidden">
      <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div><p className="text-xs uppercase tracking-[0.14em] text-brand">Transfer source</p><h2 className="mt-2 font-display text-4xl">MINDBODY</h2><p className="mt-3 max-w-2xl text-sm leading-7 text-muted">Bring the working parts of the school into Common Time: people, relationships, teachers, services, locations, availability, and lessons. Start with exported spreadsheets and review every mapping before anything is imported.</p></div>
        <div className="rounded-control border border-brand/30 bg-brand/10 p-5"><p className="text-sm font-medium">Inspection happens first</p><p className="mt-2 text-xs leading-5 text-muted">Files are read in this browser for the preview below. This step does not add, edit, or remove school records.</p></div>
      </div>
      <div className="border-t border-line bg-surface/55 p-6 sm:p-8">
        <input ref={inputRef} type="file" multiple accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain" onChange={(event) => void inspectFiles(event.target.files)} className="sr-only" />
        <button type="button" disabled={reading} onClick={() => inputRef.current?.click()} className="flex min-h-36 w-full flex-col items-center justify-center border border-dashed border-brand/50 bg-canvas px-5 py-8 text-center transition hover:border-brand hover:bg-brand/5 disabled:opacity-60"><MdUploadFile aria-hidden className="text-4xl text-brand"/><span className="mt-3 font-medium">{reading ? "Reading files…" : "Choose exported files"}</span><span className="mt-2 text-xs text-muted">CSV, TSV, or text · up to 10 MB each · select several at once</span></button>
        <p className="mt-3 text-xs leading-5 text-muted">If MINDBODY gives you an Excel file, open it and save a copy as CSV first. The original export remains unchanged.</p>
        {message ? <p role="alert" className="mt-4 text-sm text-danger">{message}</p> : null}
      </div>
    </section>

    {files.length ? <section className="ui-card p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs uppercase tracking-[0.14em] text-brand">Transfer plan</p><h2 className="mt-2 font-display text-3xl">{files.length} {files.length === 1 ? "file" : "files"} · {totalRows.toLocaleString()} records</h2></div><p className={`text-sm ${errorCount ? "text-danger" : "text-brand"}`}>{errorCount ? `${errorCount} ${errorCount === 1 ? "problem needs" : "problems need"} review` : "Ready for mapping review"}</p></div>
      <div className="mt-6 grid gap-4">{files.map((file) => <FileInspection key={file.id} file={file} changeKind={changeKind} remove={() => setFiles((current) => current.filter((item) => item.id !== file.id))}/>)}</div>
      <div className="mt-6 border-t border-line pt-6"><p className="text-sm font-medium">Next: confirm the mapping</p><p className="mt-2 text-sm leading-6 text-muted">Once every file is recognized and its required columns are present, Smart Transfer will present a combined preview of the teachers, students, families, offerings, places, and lessons it can create. No import is available from this inspection screen yet.</p></div>
    </section> : <section className="grid gap-3 sm:grid-cols-3">
      <TransferStep number="1" title="Export" detail="Download operational reports from the system you use now."/>
      <TransferStep number="2" title="Review" detail="Common Time identifies records, mappings, duplicates, and missing links."/>
      <TransferStep number="3" title="Transfer" detail="Approve one reconciled plan, then verify the imported school totals."/>
    </section>}

    <section className="ui-card p-6 opacity-70 sm:p-8"><p className="text-xs uppercase tracking-[0.14em] text-muted">More sources later</p><h2 className="mt-2 font-display text-3xl">The transfer center can grow.</h2><p className="mt-3 max-w-3xl text-sm leading-7 text-muted">MINDBODY is the first guided source. The same inspect, map, preview, and reconcile process can support other scheduling systems and ordinary spreadsheets without creating a separate migration experience for each one.</p></section>
  </div>;
}

function FileInspection({ file, changeKind, remove }: { file: InspectedFile; changeKind: (id: string, kind: MindbodyExportKind | "auto") => void; remove: () => void }) {
  const { inspection } = file;
  const errors = inspection.issues.filter((issue) => issue.severity === "error");
  return <article className="rounded-control border border-line bg-surface p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex min-w-0 items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-control bg-brand/10 text-brand"><MdDescription aria-hidden className="text-xl"/></span><div className="min-w-0"><h3 className="break-all font-medium">{file.name}</h3><p className="mt-1 text-xs text-muted">{inspection.rowCount.toLocaleString()} records · {inspection.headers.length} columns · {inspection.delimiter} separated</p></div></div><button type="button" onClick={remove} className="grid size-9 place-items-center text-xl text-muted hover:text-danger" aria-label={`Remove ${file.name}`}><MdDeleteOutline/></button></div>
    <div className="mt-4 grid gap-4 md:grid-cols-[16rem_1fr]"><label><span className="mb-1.5 block text-xs font-medium text-muted">What kind of export is this?</span><select value={file.forcedKind} onChange={(event) => changeKind(file.id, event.target.value as MindbodyExportKind | "auto")} className="h-11 w-full rounded-control border border-line bg-canvas px-3 text-sm"><option value="auto">Identify automatically</option>{mindbodyExportKinds.map((kind) => <option key={kind} value={kind}>{kindLabels[kind]}</option>)}</select></label><div className="rounded-control bg-canvas p-4">{inspection.kind === "unknown" ? <p className="flex items-center gap-2 text-sm text-danger"><MdWarningAmber/>Choose the export type so Common Time can map its columns.</p> : <><p className="flex items-center gap-2 text-sm font-medium text-brand"><MdCheckCircle/>{kindLabels[inspection.kind]}</p><div className="mt-3 flex flex-wrap gap-2">{Object.entries(inspection.mappedFields).map(([field, header]) => <span key={field} className="rounded-full border border-line px-2.5 py-1 text-xs"><span className="text-muted">{header}</span> → {fieldLabels[field] ?? field}</span>)}</div>{inspection.unmappedHeaders.length ? <p className="mt-3 text-xs leading-5 text-muted">Not currently mapped: {inspection.unmappedHeaders.join(", ")}</p> : null}</>}</div></div>
    {inspection.issues.length ? <div className="mt-4 grid gap-2">{inspection.issues.map((issue) => <p key={`${issue.code}-${issue.message}`} className={`flex items-start gap-2 rounded-control px-3 py-2 text-xs leading-5 ${issue.severity === "error" ? "bg-danger/10 text-danger" : "bg-amber-100 text-amber-950"}`}><MdWarningAmber className="mt-0.5 shrink-0"/>{issue.message}</p>)}</div> : <p className="mt-4 text-xs text-brand">All required columns were recognized. The combined record preview is the next step.</p>}
    {!errors.length && inspection.kind !== "unknown" ? <p className="sr-only">This file is ready for mapping review.</p> : null}
  </article>;
}

function TransferStep({ number, title, detail }: { number: string; title: string; detail: string }) {
  return <div className="ui-card p-5"><span className="grid size-8 place-items-center rounded-full bg-brand/10 text-sm text-brand">{number}</span><h2 className="mt-4 font-display text-2xl">{title}</h2><p className="mt-2 text-sm leading-6 text-muted">{detail}</p></div>;
}
