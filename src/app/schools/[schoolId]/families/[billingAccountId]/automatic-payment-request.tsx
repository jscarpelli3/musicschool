"use client";
import { useActionState } from "react";
import {
  generateAutomaticPaymentRequestLink,
  type AutomaticPaymentRequestState,
} from "./actions";
const initial: AutomaticPaymentRequestState = { url: null, error: null };
export function AutomaticPaymentRequest({
  schoolId,
  billingAccountId,
  active,
}: {
  schoolId: string;
  billingAccountId: string;
  active: boolean;
}) {
  const [actionState, action, pending] = useActionState(
    generateAutomaticPaymentRequestLink.bind(null, schoolId, billingAccountId),
    initial,
  );
  return (
    <section className="mt-5 rounded-control border border-line p-4">
      <p className="text-sm font-medium">
        {active
          ? "Automatic payment is active"
          : "Automatic payment authorization"}
      </p>
      <p className="mt-1 text-xs leading-5 text-muted">
        {active
          ? "The payer can manage or revoke this permission in the family portal."
          : "Prepare a private link the payer can use to choose notice timing, a monthly maximum, and authorize future itemized invoices."}
      </p>
      {!active ? (
        <form action={action}>
          <button
            disabled={pending}
            className="mt-4 rounded-control border border-brand px-4 py-2 text-sm text-brand disabled:opacity-50"
          >
            {pending ? "Preparing…" : "Prepare authorization link"}
          </button>
        </form>
      ) : null}
      {actionState.error ? (
        <p className="mt-3 text-xs text-danger">{actionState.error}</p>
      ) : null}
      {actionState.url ? (
        <div className="mt-4 rounded-control bg-brand/10 p-3">
          <p className="text-xs font-medium">Ready to send</p>
          <input
            readOnly
            value={actionState.url}
            onFocus={(event) => event.currentTarget.select()}
            className="mt-2 w-full border-b border-brand/30 bg-transparent py-2 text-xs outline-none"
          />
          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(actionState.url!)}
            className="mt-3 text-xs font-medium text-brand"
          >
            Copy link
          </button>
        </div>
      ) : null}
    </section>
  );
}
