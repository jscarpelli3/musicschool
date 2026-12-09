import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { AuthorizationForm } from "./authorization-form";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Automatic payment authorization",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const { data, error } = await createAdminClient().rpc(
    "get_automatic_payment_authorization",
    { raw_token: token },
  );
  const request = data?.[0];
  if (error || !request) notFound();
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-5 py-12 sm:py-20">
      <p className="text-xs uppercase tracking-[0.16em] text-brand">
        {request.school_name}
      </p>
      <h1 className="mt-3 font-display text-4xl sm:text-5xl">
        Set up automatic payments
      </h1>
      <p className="mt-4 max-w-xl text-base leading-7 text-muted">
        Review and choose how automatic payments should work for{" "}
        {request.billing_account_name}.
      </p>
      {request.active_mandate_id ? (
        <div className="ui-card mt-8 border border-brand/30 p-6">
          <h2 className="font-display text-3xl">Automatic payment is active</h2>
          <p className="mt-3 text-sm text-muted">
            Invoices may be charged after {request.advance_notice_days} days’
            notice
            {request.monthly_cap_cents === null
              ? ", with no monthly maximum"
              : `, up to ${new Intl.NumberFormat("en-US", { style: "currency", currency: request.currency }).format(request.monthly_cap_cents / 100)} per month`}
            .
          </p>
        </div>
      ) : request.eligible ? (
        <AuthorizationForm
          token={token}
          schoolName={request.school_name}
          accountName={request.billing_account_name}
          methodLabel={request.payment_method_label ?? "saved card"}
          lastFour={request.payment_method_last_four}
          currency={request.currency.toUpperCase()}
        />
      ) : (
        <div className="ui-card mt-8 p-6">
          <h2 className="font-display text-3xl">
            Your card is still being confirmed
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted">
            If you just finished the secure Stripe form, wait a moment and
            refresh this page. Otherwise, ask the teacher for a new
            payment-method setup link.
          </p>
        </div>
      )}
    </main>
  );
}
