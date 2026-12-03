import Link from "next/link";
import { DetailSection, EmptyDetail } from "@/components/people/detail-shell";
import { PayerRecordDetails } from "./payer-record-details";
import { CardSetupControls } from "./card-setup-controls";
import { AutomaticPaymentRequest } from "./automatic-payment-request";
import { PaymentMethodDefault } from "./payment-method-default";
import { PaymentMethodRemove } from "./payment-method-remove";

type Method = { id: string; brand: string | null; last_four: string | null; exp_month: number | null; exp_year: number | null; is_default: boolean; status: string };
type SetupRequest = { id: string; created_at: string; status: string };

export function PayerPaymentOverview({ schoolId, schoolName, billingAccountId, accountName, contact, canManage, consentState, methods, setupRequests, stripeReady, autoChargeActive, card }: {
  schoolId: string; schoolName: string; billingAccountId: string; accountName: string;
  contact: { first_name: string; last_name: string; email: string | null; phone: string | null; status: string } | null;
  canManage: boolean; consentState: string; methods: Method[]; setupRequests: SetupRequest[]; stripeReady: boolean; autoChargeActive: boolean; card?: string;
}) {
  const activeMethods = methods.filter((method) => method.status === "active");
  const consentLabel = consentState === "opted_in" ? "Texting enrolled" : consentState === "opted_out" ? "Texting stopped" : "Not enrolled for texts";
  return <DetailSection title="Payer and payments" description="Contact, portal, and payment details for this family account.">
    {contact ? <>
      <PayerRecordDetails schoolId={schoolId} billingAccountId={billingAccountId} accountName={accountName} firstName={contact.first_name} lastName={contact.last_name} email={contact.email ?? ""} phone={contact.phone ?? ""} canEdit={canManage} />
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-4 text-xs">
        <span className={consentState === "opted_in" ? "text-brand" : consentState === "opted_out" ? "text-danger" : "text-muted"}>{consentLabel}</span>
        {canManage && consentState === "not_enrolled" ? <Link href={`/sms-consent?school=${encodeURIComponent(schoolName)}`} className="text-brand">Open payer consent form →</Link> : null}
        {consentState === "opted_out" ? <span className="text-muted">The payer must text START or UNSTOP.</span> : null}
      </div>
    </> : <EmptyDetail>The billing contact record is unavailable.</EmptyDetail>}

    <div className="mt-8 border-t border-line pt-7">
      <div className="mb-5"><h3 className="font-display text-2xl">Payment</h3><p className="mt-1 text-xs leading-5 text-muted">Secure Stripe references only. Common Time never stores card numbers.</p></div>
      {card === "complete" ? <p className="mb-5 border-l-2 border-brand pl-4 text-sm">Stripe received the setup. The saved method will appear after verified reconciliation.</p> : null}
      {card === "canceled" ? <p className="mb-5 border-l-2 border-line pl-4 text-sm text-muted">Card setup was canceled. Nothing was saved.</p> : null}
      {card === "error" ? <p className="mb-5 border-l-2 border-danger pl-4 text-sm text-danger">Secure card setup could not start. No card information was collected.</p> : null}
      <div className="space-y-5">{methods.map((method) => <div key={method.id} className="grid gap-4 border-b border-line pb-5 last:border-0 sm:grid-cols-[1fr_auto]">
        <div><p className="capitalize">{method.brand ?? "Payment method"}{method.last_four ? ` ending in ${method.last_four}` : ""}</p>{method.exp_month && method.exp_year ? <p className="mt-2 text-xs text-muted">Expires {method.exp_month}/{method.exp_year}</p> : null}<span className="mt-3 block text-xs uppercase tracking-[0.14em] text-brand">{method.is_default ? "Default" : method.status}</span></div>
        {canManage && method.status !== "detached" ? <div className="grid w-full gap-3 sm:w-40">{method.status === "active" && !method.is_default ? <PaymentMethodDefault schoolId={schoolId} billingAccountId={billingAccountId} paymentMethodId={method.id} /> : null}<PaymentMethodRemove schoolId={schoolId} billingAccountId={billingAccountId} paymentMethodId={method.id} /></div> : null}
      </div>)}</div>
      {!methods.length ? <EmptyDetail>No payment method has been set up.</EmptyDetail> : null}
      {canManage ? <CardSetupControls schoolId={schoolId} billingAccountId={billingAccountId} activeMethodCount={activeMethods.length} disabled={!stripeReady} /> : null}
      {canManage && activeMethods.length ? <AutomaticPaymentRequest schoolId={schoolId} billingAccountId={billingAccountId} active={autoChargeActive} /> : null}
      {canManage && setupRequests.length ? <div className="mt-5 border-t border-line pt-5"><p className="text-xs uppercase tracking-[0.14em] text-muted">Recent setup activity</p><div className="mt-3 space-y-2">{setupRequests.map((request) => <p key={request.id} className="flex justify-between gap-4 text-xs text-muted"><span>{new Date(request.created_at).toLocaleString()}</span><span className="uppercase text-brand">{request.status}</span></p>)}</div></div> : null}
    </div>
  </DetailSection>;
}
