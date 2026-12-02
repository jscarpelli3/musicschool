import { createHash } from "node:crypto";
import { billingStatementNoticeEmail } from "@/lib/resend/billing-statement-notice-email";
import { normalizeReplyTo, schoolEmailSender } from "@/lib/resend/email-security";
import { ResendRequestError, ResendUnknownOutcomeError, sendResendEmail } from "@/lib/resend/server";
import { collectAutomaticallyAuthorizedInvoice, type PreparedAutomaticInvoiceCharge } from "@/lib/stripe/invoice-collection";
import { getStripeMode } from "@/lib/stripe/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type NoticeCandidate = {
  school_id: string;
  billing_account_id: string;
  billing_period_id: string;
  school_name: string;
  reply_to_email: string | null;
  period_label: string;
  amount_cents: number;
  currency: string;
  notice_days: number;
};

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const origin = process.env.APP_URL?.trim().replace(/\/$/, "");
  if (!origin) return Response.json({ ok: false, error: "application_origin_missing" }, { status: 500 });

  const admin = createAdminClient();
  const noticesResult = await admin.rpc("list_automatic_statement_notice_candidates", { p_limit: 25 });
  if (noticesResult.error) {
    console.error("Automatic statement candidate query failed", { code: noticesResult.error.code });
    return Response.json({ ok: false, error: "notice_candidate_query_failed" }, { status: 500 });
  }

  let noticesSent = 0;
  let noticesFailed = 0;
  for (const candidate of (noticesResult.data ?? []) as NoticeCandidate[]) {
    const amount = new Intl.NumberFormat("en-US", { style: "currency", currency: candidate.currency }).format(candidate.amount_cents / 100);
    const message = billingStatementNoticeEmail({
      schoolName: candidate.school_name,
      periodLabel: candidate.period_label,
      amount,
      noticeDays: candidate.notice_days,
      portalUrl: `${origin}/portal`,
    });
    const prepared = await admin.rpc("prepare_automatic_billing_statement_notice", {
      p_school_id: candidate.school_id,
      p_billing_period_id: candidate.billing_period_id,
      p_from_address: schoolEmailSender(candidate.school_name),
      p_subject: message.subject,
      p_body_sha256: createHash("sha256").update(`${message.text}\n${message.html}`).digest("hex"),
    }).maybeSingle();
    if (prepared.error || !prepared.data) {
      noticesFailed += 1;
      continue;
    }
    try {
      const sent = await sendResendEmail({
        from: schoolEmailSender(candidate.school_name),
        to: prepared.data.recipient_email,
        subject: message.subject,
        html: message.html,
        text: message.text,
        replyTo: normalizeReplyTo(candidate.reply_to_email),
        idempotencyKey: prepared.data.idempotency_key,
        messageKind: "billing_statement_notice",
      });
      const completed = await admin.rpc("complete_billing_statement_notice_submission", {
        p_delivery_id: prepared.data.notice_delivery_id,
        p_provider_email_id: sent.id,
      });
      if (completed.error) throw completed.error;
      noticesSent += 1;
    } catch (caught) {
      if (caught instanceof ResendUnknownOutcomeError) {
        await admin.rpc("mark_billing_statement_notice_reconciliation_required", { p_delivery_id: prepared.data.notice_delivery_id });
      } else {
        const provider = caught instanceof ResendRequestError ? caught : null;
        await admin.rpc("fail_billing_statement_notice_submission", {
          p_delivery_id: prepared.data.notice_delivery_id,
          p_code: provider?.code ?? undefined,
        });
      }
      noticesFailed += 1;
    }
  }

  const chargesResult = await admin.rpc("claim_due_automatic_invoice_collections", {
    p_livemode: getStripeMode() === "live",
    p_limit: 25,
  });
  if (chargesResult.error) {
    console.error("Automatic invoice charge claim failed", { code: chargesResult.error.code });
    return Response.json({ ok: false, error: "charge_claim_failed", noticesSent, noticesFailed }, { status: 500 });
  }

  let chargesSubmitted = 0;
  let chargesFailed = 0;
  let chargesNeedAttention = 0;
  for (const charge of (chargesResult.data ?? []) as PreparedAutomaticInvoiceCharge[]) {
    try {
      const result = await collectAutomaticallyAuthorizedInvoice(charge);
      if (["succeeded", "processing", "submitted"].includes(result.status)) chargesSubmitted += 1;
      else {
        chargesFailed += 1;
        if (result.status === "requires_action") chargesNeedAttention += 1;
      }
    } catch (caught) {
      console.error("Automatic invoice charge has an unknown provider outcome", {
        paymentAttemptId: charge.payment_attempt_id,
        message: caught instanceof Error ? caught.message : "unknown",
      });
      await admin.rpc("record_platform_incident", {
        p_fingerprint: `automatic-payment-unknown:${charge.payment_attempt_id}`,
        p_provider: "stripe",
        p_severity: "urgent",
        p_title: "Automatic payment outcome needs attention",
        p_summary: "Stripe may have received an automatic invoice charge, but Common Time could not confirm its outcome. Do not retry until it is reconciled.",
        p_source_kind: "payment_attempt",
        p_source_id: charge.payment_attempt_id,
        p_school_id: charge.school_id,
        p_metadata: { billing_period_id: charge.billing_period_id },
      });
      chargesNeedAttention += 1;
    }
  }

  const failed = noticesFailed + chargesFailed + chargesNeedAttention;
  return Response.json({
    ok: failed === 0,
    noticeCandidates: noticesResult.data?.length ?? 0,
    noticesSent,
    noticesFailed,
    chargeCandidates: chargesResult.data?.length ?? 0,
    chargesSubmitted,
    chargesFailed,
    chargesNeedAttention,
  }, { status: failed === 0 ? 200 : 207 });
}
