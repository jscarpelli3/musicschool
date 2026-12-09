"use client";

import { useActionState } from "react";
import { updatePayerRecord, type PayerRecordState } from "./actions";

const initial: PayerRecordState = { ok: false, message: "" };
const field = "mt-2 w-full border-b border-line bg-transparent py-2 text-sm outline-none focus:border-brand";

export function PayerRecordDetails({ schoolId, billingAccountId, accountName, firstName, lastName, email, phone, canEdit }: {
  schoolId: string; billingAccountId: string; accountName: string; firstName: string; lastName: string; email: string; phone: string; canEdit: boolean;
}) {
  const [state, action, pending] = useActionState(updatePayerRecord.bind(null, schoolId, billingAccountId), initial);
  if (!canEdit) return <dl className="grid gap-5 sm:grid-cols-2"><div><dt className="text-xs text-muted">Family account</dt><dd className="mt-1 text-sm">{accountName}</dd></div><div><dt className="text-xs text-muted">Payer</dt><dd className="mt-1 text-sm">{[firstName, lastName].filter(Boolean).join(" ")}</dd></div><div><dt className="text-xs text-muted">Email</dt><dd className="mt-1 text-sm">{email}</dd></div><div><dt className="text-xs text-muted">Mobile</dt><dd className="mt-1 text-sm">{phone}</dd></div></dl>;
  return <form action={action} className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
    <label className="sm:col-span-2"><span className="text-xs text-muted">Family account name</span><input name="accountName" required maxLength={120} defaultValue={accountName} className={field} /></label>
    <label><span className="text-xs text-muted">Payer first name</span><input name="firstName" maxLength={80} defaultValue={firstName} className={field} /></label>
    <label><span className="text-xs text-muted">Payer last name</span><input name="lastName" maxLength={80} defaultValue={lastName} className={field} /></label>
    <label><span className="text-xs text-muted">Payer email</span><input name="email" type="email" required defaultValue={email} className={field} /><span className="mt-2 block text-xs leading-5 text-muted">Used for invoices and family portal access.</span></label>
    <label><span className="text-xs text-muted">Mobile number <span className="text-[0.68rem]">(optional)</span></span><input name="phone" type="tel" defaultValue={phone} className={field} /></label>
    <div className="flex items-center gap-4 sm:col-span-2"><button disabled={pending} className="rounded-control border border-brand px-5 py-2.5 text-sm font-medium text-brand hover:bg-brand hover:text-canvas disabled:opacity-50">{pending ? "Saving…" : "Save payer information"}</button>{state.message ? <p role="status" className={`text-sm ${state.ok ? "text-muted" : "text-danger"}`}>{state.message}</p> : null}</div>
  </form>;
}
