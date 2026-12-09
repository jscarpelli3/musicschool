"use client";
import { useState } from "react";
import { AppSelect } from "@/components/ui/app-select";
import { HoldToConfirm } from "@/components/ui/hold-to-confirm";
import { authorizeAutomaticPayment } from "./actions";
export function AuthorizationForm({
  token,
  schoolName,
  accountName,
  methodLabel,
  lastFour,
  currency,
}: {
  token: string;
  schoolName: string;
  accountName: string;
  methodLabel: string;
  lastFour: string | null;
  currency: string;
}) {
  const [cap, setCap] = useState("");
  const [noCap, setNoCap] = useState(true);
  const [days, setDays] = useState(3);
  return (
    <section className="ui-card mt-8 p-6 sm:p-8">
      <h2 className="font-display text-3xl">Authorize automatic payment</h2>
      <p className="mt-3 text-sm leading-6 text-muted">
        Future itemized invoices from {schoolName} may be charged to{" "}
        {methodLabel}
        {lastFour ? ` ending in ${lastFour}` : ""} only after your selected
        notice period.
      </p>
      <p className="mt-3 text-xs leading-5 text-muted">
        This is optional. Your payment method is already saved securely with
        Stripe.
      </p>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <label className="text-xs text-muted">
          Monthly maximum
          <input
            disabled={noCap}
            value={cap}
            onChange={(e) => setCap(e.target.value)}
            inputMode="decimal"
            className="mt-2 w-full border-b border-line bg-transparent py-2 text-ink outline-none"
          />
        </label>
        <label className="text-xs text-muted">
          Notice before each charge
          <AppSelect
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="mt-2 w-full border-b border-line bg-transparent py-2"
          >
            <option value={1}>1 day</option>
            <option value={3}>3 days</option>
            <option value={5}>5 days</option>
            <option value={7}>7 days</option>
            <option value={14}>14 days</option>
          </AppSelect>
        </label>
        <label className="flex gap-3 text-sm text-muted sm:col-span-2">
          <input
            type="checkbox"
            checked={noCap}
            onChange={(e) => setNoCap(e.target.checked)}
          />
          Do not set a monthly maximum
        </label>
      </div>
      <p className="mt-6 border-l border-line pl-4 text-xs leading-6 text-muted">
        I authorize {schoolName} to charge future itemized invoices for{" "}
        {accountName} after {days} days’ notice.{" "}
        {noCap
          ? "I have not set a monthly maximum."
          : `Combined automatic charges may not exceed ${cap || "0.00"} ${currency} per month.`}{" "}
        I can revoke this authorization for future charges.
      </p>
      <div className="mt-6">
        <HoldToConfirm
          action={() => authorizeAutomaticPayment(token, cap, noCap, days)}
          idleLabel="Hold to authorize automatic payment"
          refreshOnSuccess
        />
        <button
          type="button"
          onClick={() => window.close()}
          className="mt-4 text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
        >
          Not now
        </button>
      </div>
    </section>
  );
}
