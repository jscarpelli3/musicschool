"use server";

import { createHash, randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkSchoolCapability } from "@/lib/auth/school-capabilities";
import {
  CardSetupWorkflowError,
  createFamilyCardSetup,
} from "@/lib/stripe/payment-methods";
import { getStripe } from "@/lib/stripe/server";
import { collectApprovedInvoice } from "@/lib/stripe/invoice-collection";
import {
  cancelOpenInvoiceCheckout,
  createApprovedInvoiceCheckout,
  reconcileOpenInvoiceCheckout,
} from "@/lib/stripe/invoice-checkout";
import { normalizeE164 } from "@/lib/phone";
import { ensurePortalAuthIdentity } from "@/lib/portal/auth-identities";
import {
  billingApprovalEmail,
  type BillingApprovalEmailGroup,
  type BillingApprovalEmailLine,
} from "@/lib/resend/billing-approval-email";
import { billingStatementNoticeEmail } from "@/lib/resend/billing-statement-notice-email";
import { paymentReceiptEmail } from "@/lib/resend/payment-receipt-email";
import {
  normalizeReplyTo,
  schoolEmailSender,
} from "@/lib/resend/email-security";
import {
  EmailDeliveryPolicyError,
  ResendRequestError,
  ResendUnknownOutcomeError,
  sendResendEmail,
} from "@/lib/resend/server";
import {
  protectServerAction,
  RequestBoundaryError,
} from "@/lib/security/request-boundary";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  getTwilioMessagingServiceSid,
  sendTwilioMessage,
  TwilioRequestError,
} from "@/lib/twilio/server";

export type CardSetupLinkState = {
  url: string | null;
  error: string | null;
  recovery?: "payments" | null;
};
export type AutomaticPaymentRequestState = {
  url: string | null;
  error: string | null;
};
export type BillingApprovalSmsState = { ok: boolean; message: string };
export type BillingContactPhoneState = { ok: boolean; message: string };
export type BillingApprovalEmailState = { ok: boolean; message: string };
export type BillingStatementNoticeState = { ok: boolean; message: string };
export type BillingContactEmailState = { ok: boolean; message: string };
export type FamilyRecordState = { ok: boolean; message: string };
export type PayerRecordState = { ok: boolean; message: string };
export type BillingAdjustmentState = { ok: boolean; message: string };
export type PreparedInvoice = {
  id: string;
  billingAccountId: string;
  familyName: string;
  label: string;
  amountDueCents: number;
  currency: string;
  status: string;
  collectionMethod: "stripe_or_outside" | "outside_only";
  hasLocalOfferingLines: boolean;
  lines: Array<{
    id: string;
    description: string;
    serviceDate: string | null;
    startsAt: string | null;
    durationMinutes: number | null;
    amountCents: number;
    sourceType: string;
  }>;
  outstandingLessons: Array<{
    lessonEventId: string;
    studentName: string;
    offeringName: string;
    serviceDate: string;
    startsAt: string;
    amountCents: number;
    currency: string;
  }>;
  payerReviewReason: string | null;
  payerReviewNote: string | null;
  hasActivePaymentMethod: boolean;
  automaticPaymentState: string | null;
  latestPaymentAttempt: {
    id: string;
    status: string;
    failureMessage: string | null;
    usesSavedMethod: boolean;
    hostedLinkOpen: boolean;
  } | null;
  settlements: Array<{
    id: string;
    entryType: string;
    method: string | null;
    amountCents: number;
    occurredAt: string;
    reference: string | null;
    note: string | null;
    sourceEntryId: string | null;
  }>;
  stripePayments: Array<{
    id: string;
    amountCents: number;
    succeededAt: string | null;
  }>;
  stripeRefunds: Array<{
    id: string;
    paymentAttemptId: string;
    amountCents: number;
    status: string;
    reason: string | null;
    createdAt: string;
  }>;
  outstandingCents: number;
};
export type BillingDraftState = {
  ok: boolean;
  message: string;
  periodId: string | null;
  invoice: PreparedInvoice | null;
  existing?: boolean;
};
export type BillingLineDeferState = { ok: boolean; message: string };
export type BillingLessonAddState = { ok: boolean; message: string };

export async function updateFamilyRecord(
  schoolId: string,
  billingAccountId: string,
  _previous: FamilyRecordState,
  formData: FormData,
): Promise<FamilyRecordState> {
  void _previous;
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const accountName = String(formData.get("accountName") ?? "").trim();
  if (!firstName && !lastName)
    return {
      ok: false,
      message: "Enter a first name, a last name, or both for the payer.",
    };
  if (
    firstName.length > 80 ||
    lastName.length > 80 ||
    !accountName ||
    accountName.length > 120
  )
    return { ok: false, message: "Check the names and family account name." };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect(`/login?next=${path}`);
  if (
    !(await checkSchoolCapability(supabase, schoolId, "school.billing.manage"))
  )
    return {
      ok: false,
      message: "You do not have permission to edit this family.",
    };
  const { error } = await supabase.rpc("update_family_record", {
    p_account_name: accountName,
    p_billing_account_id: billingAccountId,
    p_first_name: firstName,
    p_last_name: lastName,
    p_school_id: schoolId,
  });
  if (error)
    return {
      ok: false,
      message: "The family record could not be saved. Nothing changed.",
    };
  revalidatePath(path);
  revalidatePath(`/schools/${schoolId}`);
  revalidatePath(`/schools/${schoolId}/families`);
  return { ok: true, message: "Family record saved." };
}

export async function updatePayerRecord(
  schoolId: string,
  billingAccountId: string,
  previous: PayerRecordState,
  formData: FormData,
): Promise<PayerRecordState> {
  void previous;
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const accountName = String(formData.get("accountName") ?? "").trim();
  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const rawPhone = String(formData.get("phone") ?? "").trim();
  const phone = rawPhone ? normalizeE164(rawPhone) : "";
  if (!firstName && !lastName) return { ok: false, message: "Enter at least a first or last name for the payer." };
  if (!accountName || accountName.length > 120 || firstName.length > 80 || lastName.length > 80) return { ok: false, message: "Check the payer and account names." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 320) return { ok: false, message: "Enter a valid payer email address." };
  if (rawPhone && !phone) return { ok: false, message: "Enter a valid mobile number, including country code when outside the US, or leave it blank." };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect(`/login?next=${path}`);
  if (!(await checkSchoolCapability(supabase, schoolId, "school.billing.manage"))) return { ok: false, message: "You do not have permission to edit this payer." };
  try {
    await ensurePortalAuthIdentity(email);
  } catch {
    return { ok: false, message: "The payer portal identity could not be prepared, so nothing changed. Try again shortly." };
  }
  const { data: cancelledCount, error } = await supabase.rpc("update_payer_record", {
    p_school_id: schoolId,
    p_billing_account_id: billingAccountId,
    p_account_name: accountName,
    p_first_name: firstName,
    p_last_name: lastName,
    p_email: email,
    p_phone: phone ?? "",
  });
  if (error?.message.includes("duplicate_payer_email")) return { ok: false, message: "This email already belongs to another payer at this school." };
  if (error) return { ok: false, message: "The payer record could not be saved. Nothing changed." };
  revalidatePath(path);
  revalidatePath(`/schools/${schoolId}`);
  revalidatePath(`/schools/${schoolId}/families`);
  return { ok: true, message: cancelledCount ? `Payer information saved. ${cancelledCount} old approval ${cancelledCount === 1 ? "link was" : "links were"} cancelled; send the invoice again to the new email.` : "Payer information saved." };
}

async function readBillingApprovalEmailDetails(
  schoolId: string,
  billingPeriodId: string,
  currency: string,
) {
  const supabase = await createClient();
  const { data: lines, error: linesError } = await supabase
    .from("billing_line_items")
    .select("id,description,service_date,amount_cents,source_type,source_id")
    .eq("school_id", schoolId)
    .eq("billing_period_id", billingPeriodId)
    .order("service_date", { ascending: true, nullsFirst: false })
    .order("created_at");
  if (linesError || !lines?.length) return null;

  const lessonIds = lines
    .filter((line) => line.source_type === "lesson" && line.source_id)
    .map((line) => line.source_id as string);
  const seriesIds = lines
    .filter((line) => line.source_type === "lesson_series" && line.source_id)
    .map((line) => line.source_id as string);
  const [
    { data: events, error: eventsError },
    { data: series, error: seriesError },
  ] = await Promise.all([
    lessonIds.length
      ? supabase
          .from("lesson_events")
          .select("id,student_id")
          .eq("school_id", schoolId)
          .in("id", lessonIds)
      : Promise.resolve({ data: [], error: null }),
    seriesIds.length
      ? supabase
          .from("lesson_series")
          .select("id,student_id")
          .eq("school_id", schoolId)
          .in("id", seriesIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (eventsError || seriesError) return null;
  const studentBySource = new Map<string, string>(
    [...(events ?? []), ...(series ?? [])].map((source) => [
      source.id,
      source.student_id,
    ]),
  );
  const studentIds = [...new Set(studentBySource.values())];
  const { data: students, error: studentsError } = studentIds.length
    ? await supabase
        .from("people")
        .select("id,first_name,last_name,preferred_name")
        .eq("school_id", schoolId)
        .in("id", studentIds)
    : { data: [], error: null };
  if (studentsError) return null;

  const studentName = new Map(
    (students ?? []).map((student) => [
      student.id,
      `${student.preferred_name || student.first_name}${student.last_name ? ` ${student.last_name}` : ""}`,
    ]),
  );
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency });
  const groups = new Map<string, BillingApprovalEmailGroup>();
  const otherLines: BillingApprovalEmailLine[] = [];
  for (const line of lines) {
    const emailLine = {
      description: line.description,
      serviceDate: line.service_date,
      amount: money.format((line.amount_cents ?? 0) / 100),
    };
    const studentId = line.source_id
      ? studentBySource.get(line.source_id)
      : null;
    if (!studentId) {
      otherLines.push(emailLine);
      continue;
    }
    const group = groups.get(studentId) ?? {
      studentName: studentName.get(studentId) ?? "Student",
      lessonCount: 0,
      lines: [],
    };
    group.lines.push(emailLine);
    if (line.source_type === "lesson") group.lessonCount += 1;
    groups.set(studentId, group);
  }
  return { studentGroups: [...groups.values()], otherLines };
}

async function readPreparedInvoice(
  schoolId: string,
  billingAccountId: string,
  periodId: string,
): Promise<PreparedInvoice | null> {
  const supabase = await createClient();
  const [
    { data: period },
    { data: account },
    { data: lines },
    { data: outstandingLessons },
    { data: approvals },
    { data: attempts },
    { data: methods },
    { data: settlements },
    { data: readiness },
  ] = await Promise.all([
    supabase
      .from("billing_periods")
      .select("id,label,amount_due_cents,currency,status,collection_method")
      .eq("school_id", schoolId)
      .eq("billing_account_id", billingAccountId)
      .eq("id", periodId)
      .single(),
    supabase
      .from("billing_accounts")
      .select("name")
      .eq("school_id", schoolId)
      .eq("id", billingAccountId)
      .single(),
    supabase
      .from("billing_line_items")
      .select(
        "id,description,service_date,amount_cents,source_type,source_id,metadata",
      )
      .eq("school_id", schoolId)
      .eq("billing_period_id", periodId)
      .order("service_date", { ascending: true, nullsFirst: false })
      .order("created_at"),
    supabase.rpc("get_outstanding_lessons_for_billing_account", {
      p_school_id: schoolId,
      p_billing_account_id: billingAccountId,
    }),
    supabase
      .from("billing_approval_requests")
      .select("approval_status,rejection_reason_code,rejection_note")
      .eq("school_id", schoolId)
      .eq("billing_period_id", periodId)
      .order("created_at", { ascending: false })
      .limit(1),
    supabase
      .from("payment_attempts")
      .select(
        "id,status,failure_message,payment_method_id,amount_cents,succeeded_at",
      )
      .eq("school_id", schoolId)
      .eq("billing_period_id", periodId)
      .order("created_at", { ascending: false }),
    supabase
      .from("billing_payment_methods")
      .select("id")
      .eq("school_id", schoolId)
      .eq("billing_account_id", billingAccountId)
      .eq("status", "active")
      .limit(1),
    supabase
      .from("invoice_settlement_entries")
      .select(
        "id,entry_type,method,amount_cents,occurred_at,reference,note,source_entry_id",
      )
      .eq("school_id", schoolId)
      .eq("billing_period_id", periodId)
      .order("created_at"),
    supabase
      .rpc("get_billing_collection_readiness", {
        p_school_id: schoolId,
        p_billing_period_id: periodId,
      })
      .maybeSingle(),
  ]);
  if (!period || !account || !lines) return null;
  const lessonSourceIds = lines
    .filter((line) => line.source_type === "lesson" && line.source_id)
    .map((line) => line.source_id as string);
  const { data: lessonEvents, error: lessonEventsError } =
    lessonSourceIds.length
      ? await supabase
          .from("lesson_events")
          .select("id,starts_at,ends_at")
          .eq("school_id", schoolId)
          .in("id", lessonSourceIds)
      : { data: [], error: null };
  if (lessonEventsError) return null;
  const lessonEventById = new Map(
    (lessonEvents ?? []).map((event) => [event.id, event]),
  );
  const latestAttempt = attempts?.[0] ?? null;
  const activeCheckout =
    latestAttempt && !latestAttempt.payment_method_id
      ? await createAdminClient()
          .from("invoice_checkout_requests")
          .select("id")
          .eq("payment_attempt_id", latestAttempt.id)
          .eq("status", "open")
          .maybeSingle()
      : { data: null, error: null };
  if (activeCheckout.error) return null;
  const succeededAttempts = (attempts ?? []).filter(
    (item) => item.status === "succeeded",
  );
  const refundResult = succeededAttempts.length
    ? await supabase
        .from("payment_refunds")
        .select("id,payment_attempt_id,amount_cents,status,reason,created_at")
        .eq("school_id", schoolId)
        .in(
          "payment_attempt_id",
          succeededAttempts.map((item) => item.id),
        )
    : { data: [], error: null };
  const reversedIds = new Set(
    (settlements ?? [])
      .filter(
        (entry) => entry.entry_type === "reversal" && entry.source_entry_id,
      )
      .map((entry) => entry.source_entry_id),
  );
  const resolvedOutside = (settlements ?? [])
    .filter(
      (entry) =>
        !reversedIds.has(entry.id) &&
        ["external_payment", "write_off"].includes(entry.entry_type),
    )
    .reduce((sum, entry) => sum + entry.amount_cents, 0);
  const stripePaid = succeededAttempts.reduce(
    (sum, item) => sum + item.amount_cents,
    0,
  );
  return {
    id: period.id,
    billingAccountId,
    familyName: account.name,
    label: period.label,
    amountDueCents: period.amount_due_cents,
    currency: period.currency,
    status: period.status,
    collectionMethod:
      period.collection_method === "outside_only"
        ? "outside_only"
        : "stripe_or_outside",
    hasLocalOfferingLines: lines.some((line) => {
      const metadata =
        line.metadata &&
        typeof line.metadata === "object" &&
        !Array.isArray(line.metadata)
          ? line.metadata
          : null;
      const state =
        metadata && "offering_catalog_state_at_lock" in metadata
          ? metadata.offering_catalog_state_at_lock
          : null;
      return state === "local_only" || state === "legacy_unsynced";
    }),
    lines: lines.map((line) => {
      const event = line.source_id ? lessonEventById.get(line.source_id) : null;
      const metadata =
        line.metadata &&
        typeof line.metadata === "object" &&
        !Array.isArray(line.metadata)
          ? line.metadata
          : null;
      const metadataStart =
        metadata &&
        "operational_starts_at" in metadata &&
        typeof metadata.operational_starts_at === "string"
          ? metadata.operational_starts_at
          : null;
      const startsAt = event?.starts_at ?? metadataStart;
      const durationMinutes = event
        ? Math.max(
            1,
            Math.round(
              (new Date(event.ends_at).getTime() -
                new Date(event.starts_at).getTime()) /
                60_000,
            ),
          )
        : null;
      return {
        id: line.id,
        description: line.description,
        serviceDate: line.service_date,
        startsAt,
        durationMinutes,
        amountCents: line.amount_cents ?? 0,
        sourceType: line.source_type,
      };
    }),
    outstandingLessons: (outstandingLessons ?? []).map((lesson) => ({
      lessonEventId: lesson.lesson_event_id,
      studentName: lesson.student_name,
      offeringName: lesson.offering_name,
      serviceDate: lesson.service_date,
      startsAt: lesson.starts_at,
      amountCents: lesson.amount_cents,
      currency: lesson.currency,
    })),
    payerReviewReason:
      approvals?.[0]?.approval_status === "rejected"
        ? approvals[0].rejection_reason_code
        : null,
    payerReviewNote:
      approvals?.[0]?.approval_status === "rejected"
        ? approvals[0].rejection_note
        : null,
    hasActivePaymentMethod: Boolean(methods?.length),
    automaticPaymentState:
      readiness?.authorization_source === "active_mandate"
        ? readiness.readiness
        : null,
    latestPaymentAttempt: latestAttempt
      ? {
          id: latestAttempt.id,
          status: latestAttempt.status,
          failureMessage: latestAttempt.failure_message,
          usesSavedMethod: Boolean(latestAttempt.payment_method_id),
          hostedLinkOpen: Boolean(activeCheckout.data),
        }
      : null,
    settlements: (settlements ?? []).map((entry) => ({
      id: entry.id,
      entryType: entry.entry_type,
      method: entry.method,
      amountCents: entry.amount_cents,
      occurredAt: entry.occurred_at,
      reference: entry.reference,
      note: entry.note,
      sourceEntryId: entry.source_entry_id,
    })),
    stripePayments: succeededAttempts.map((item) => ({
      id: item.id,
      amountCents: item.amount_cents,
      succeededAt: item.succeeded_at,
    })),
    stripeRefunds: (refundResult.data ?? []).map((item) => ({
      id: item.id,
      paymentAttemptId: item.payment_attempt_id,
      amountCents: item.amount_cents,
      status: item.status,
      reason: item.reason,
      createdAt: item.created_at,
    })),
    outstandingCents: Math.max(
      period.amount_due_cents - stripePaid - resolvedOutside,
      0,
    ),
  };
}

async function addLessonTimingToApprovalSnapshot(
  schoolId: string,
  billingPeriodId: string,
  approvalRequestId: string,
  timeZone: string,
) {
  const admin = createAdminClient();
  const { data: lines, error: lineError } = await admin
    .from("billing_line_items")
    .select(
      "description,service_date,amount_cents,source_type,source_id,created_at",
    )
    .eq("school_id", schoolId)
    .eq("billing_period_id", billingPeriodId)
    .order("service_date", { ascending: true, nullsFirst: false })
    .order("created_at");
  if (lineError || !lines) return;
  const lessonIds = lines
    .filter((line) => line.source_type === "lesson" && line.source_id)
    .map((line) => line.source_id as string);
  const { data: events, error: eventError } = lessonIds.length
    ? await admin
        .from("lesson_events")
        .select("id,starts_at,ends_at")
        .eq("school_id", schoolId)
        .in("id", lessonIds)
    : { data: [], error: null };
  if (eventError) return;
  const eventById = new Map((events ?? []).map((event) => [event.id, event]));
  const snapshot = lines.map((line) => {
    const event = line.source_id ? eventById.get(line.source_id) : null;
    return {
      label: line.description,
      detail: line.service_date ?? "Period adjustment",
      amount_cents: line.amount_cents,
      ...(event
        ? {
            starts_at: event.starts_at,
            starts_label: new Intl.DateTimeFormat("en-US", {
              timeZone,
              weekday: "short",
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            }).format(new Date(event.starts_at)),
            duration_minutes: Math.max(
              1,
              Math.round(
                (new Date(event.ends_at).getTime() -
                  new Date(event.starts_at).getTime()) /
                  60_000,
              ),
            ),
          }
        : {}),
    };
  });
  const { error: updateError } = await admin
    .from("billing_approval_requests")
    .update({ line_items: snapshot })
    .eq("school_id", schoolId)
    .eq("id", approvalRequestId);
  if (updateError)
    console.error("Approval snapshot timing enrichment failed", {
      approvalRequestId,
      code: updateError.code,
    });
}

async function readEditableInvoiceForMonth(
  schoolId: string,
  billingAccountId: string,
  month: string,
) {
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("billing_periods")
    .select("id")
    .eq("school_id", schoolId)
    .eq("billing_account_id", billingAccountId)
    .eq("period_start", `${month}-01`)
    .in("status", ["draft", "review"])
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return existing
    ? readPreparedInvoice(schoolId, billingAccountId, existing.id)
    : null;
}

export async function loadPreparedInvoice(
  schoolId: string,
  billingAccountId: string,
  periodId: string,
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (
    !auth?.claims?.sub ||
    !(await checkSchoolCapability(supabase, schoolId, "school.billing.manage"))
  )
    return null;
  try {
    await reconcileOpenInvoiceCheckout(schoolId, billingAccountId, periodId);
  } catch (error) {
    console.error("Hosted invoice payment status reconciliation failed", {
      schoolId,
      billingAccountId,
      periodId,
      name: error instanceof Error ? error.name : "unknown",
    });
  }
  return readPreparedInvoice(schoolId, billingAccountId, periodId);
}

export async function discardEditableInvoice(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (
    !auth?.claims?.sub ||
    !(await checkSchoolCapability(supabase, schoolId, "school.billing.manage"))
  ) {
    return {
      ok: false,
      message: "You do not have permission to discard this invoice draft.",
    };
  }

  const { error } = await supabase.rpc("discard_editable_billing_period", {
    p_school_id: schoolId,
    p_billing_account_id: billingAccountId,
    p_billing_period_id: billingPeriodId,
  });
  if (error) {
    const message = error.message.includes("invoice_is_not_editable")
      ? "This invoice has already moved beyond the editable draft stage."
      : "The draft could not be discarded. Nothing was changed.";
    return { ok: false, message };
  }

  revalidatePath(`/schools/${schoolId}/invoices`);
  revalidatePath(`/schools/${schoolId}/families/${billingAccountId}`);
  return {
    ok: true,
    message: "Draft discarded. Its lessons are available for another invoice.",
  };
}

export async function collectFamilyInvoice(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
) {
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId)
    return {
      ok: false,
      message: "Sign in again before collecting this payment.",
    };
  if (
    !(await checkSchoolCapability(supabase, schoolId, "school.billing.manage"))
  )
    return {
      ok: false,
      message: "You do not have permission to collect this payment.",
    };
  const { data: collectionChoice } = await supabase
    .from("billing_periods")
    .select("collection_method")
    .eq("school_id", schoolId)
    .eq("billing_account_id", billingAccountId)
    .eq("id", billingPeriodId)
    .maybeSingle();
  if (collectionChoice?.collection_method === "outside_only")
    return {
      ok: false,
      message:
        "This invoice is marked for outside payment only. Record the payment received elsewhere instead.",
    };
  try {
    await protectServerAction({
      scope: "billing.invoice.collect",
      subject: `actor:${profileId}|school:${schoolId}|period:${billingPeriodId}`,
      limit: 3,
      windowSeconds: 3600,
    });
    const { data: readiness, error } = await supabase
      .rpc("get_billing_collection_readiness", {
        p_school_id: schoolId,
        p_billing_period_id: billingPeriodId,
      })
      .maybeSingle();
    if (
      error ||
      !readiness ||
      readiness.readiness !== "ready" ||
      readiness.authorization_source !== "exact_approval" ||
      !readiness.approval_request_id
    ) {
      return {
        ok: false,
        message:
          "This exact statement is not currently approved and ready to collect.",
      };
    }
    const result = await collectApprovedInvoice({
      schoolId,
      billingAccountId,
      billingPeriodId,
      approvalRequestId: readiness.approval_request_id,
      actorProfileId: profileId,
      amountCents: readiness.amount_cents,
      currency: readiness.currency,
    });
    revalidatePath(path);
    if (
      result.status === "succeeded" ||
      result.status === "processing" ||
      result.status === "submitted"
    )
      return {
        ok: true,
        message:
          "Payment submitted. Stripe's verified confirmation will mark the statement paid.",
      };
    if (result.status === "requires_action")
      return {
        ok: false,
        message:
          "The bank requires payer authentication. No second charge was attempted; ask the payer to update or authenticate their method.",
      };
    return {
      ok: false,
      message:
        "The payment was declined. The statement remains unpaid and can be retried after the payment method is corrected.",
    };
  } catch (caught) {
    console.error("Approved invoice collection failed", {
      schoolId,
      billingAccountId,
      billingPeriodId,
      name: caught instanceof Error ? caught.name : "unknown",
    });
    const message = caught instanceof Error ? caught.message : "";
    if (
      caught instanceof RequestBoundaryError &&
      caught.code === "rate_limited"
    )
      return {
        ok: false,
        message:
          "Too many collection attempts were requested. Review the existing payment status before trying later.",
      };
    if (message.includes("already in progress or has succeeded"))
      return {
        ok: false,
        message:
          "This statement already has a payment in progress or completed. Refresh to see its status.",
      };
    if (message.includes("Do not retry")) return { ok: false, message };
    return {
      ok: false,
      message:
        message ||
        "The payment could not be submitted. Nothing was marked paid.",
    };
  }
}

export async function createOneTimeInvoicePaymentLink(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (
    !profileId ||
    !(await checkSchoolCapability(supabase, schoolId, "school.billing.manage"))
  )
    return {
      ok: false as const,
      message: "You do not have permission to prepare this payment link.",
    };
  try {
    await protectServerAction({
      scope: "billing.invoice.one_time_link",
      subject: `actor:${profileId}|school:${schoolId}|period:${billingPeriodId}`,
      limit: 5,
      windowSeconds: 3600,
      blockSeconds: 900,
    });
    const url = await createApprovedInvoiceCheckout(null, {
      schoolId,
      billingAccountId,
      billingPeriodId,
    });
    return {
      ok: true as const,
      message:
        "One-time payment link ready. It expires within 24 hours and does not authorize future charges.",
      url,
    };
  } catch (caught) {
    const detail = caught instanceof Error ? caught.message : "";
    const message = detail.includes("already in progress")
      ? "This invoice already has a payment in progress. Refresh before trying again."
      : detail.includes("connecting Stripe")
        ? "Finish the school’s Stripe setup before creating a payment link."
        : "The one-time payment link could not be prepared. Nothing was charged.";
    return { ok: false as const, message };
  }
}

export async function cancelOneTimeInvoicePaymentLink(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (
    !profileId ||
    !(await checkSchoolCapability(supabase, schoolId, "school.billing.manage"))
  )
    return {
      ok: false as const,
      message: "You do not have permission to cancel this payment link.",
    };
  try {
    await protectServerAction({
      scope: "billing.invoice.cancel_one_time_link",
      subject: `actor:${profileId}|school:${schoolId}|period:${billingPeriodId}`,
      limit: 10,
      windowSeconds: 3600,
    });
    await cancelOpenInvoiceCheckout(
      schoolId,
      billingAccountId,
      billingPeriodId,
    );
    revalidatePath(`/schools/${schoolId}/families/${billingAccountId}`);
    return {
      ok: true as const,
      message:
        "The one-time payment link is cancelled. It can no longer be used.",
    };
  } catch (caught) {
    return {
      ok: false as const,
      message:
        caught instanceof Error
          ? caught.message
          : "The link could not be cancelled safely.",
    };
  }
}

export async function recordInvoiceSettlement(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
  input: {
    type: "external_payment" | "write_off" | "external_refund" | "reversal";
    method?: string;
    amountCents: number;
    occurredAt?: string;
    reference?: string;
    note?: string;
    sourceEntryId?: string;
    sendReceipt?: boolean;
  },
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (
    !profileId ||
    !(await checkSchoolCapability(supabase, schoolId, "school.billing.manage"))
  )
    return {
      ok: false as const,
      message: "You do not have permission to change this invoice balance.",
    };
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents <= 0)
    return {
      ok: false as const,
      message: "Enter a valid amount greater than zero.",
    };
  try {
    await protectServerAction({
      scope: "billing.invoice.settlement",
      subject: `actor:${profileId}|school:${schoolId}|period:${billingPeriodId}`,
      limit: 20,
      windowSeconds: 3600,
    });
    const admin = createAdminClient();
    const { data: settlementEntryId, error } = await admin.rpc(
      "record_invoice_settlement_entry",
      {
        p_school_id: schoolId,
        p_billing_account_id: billingAccountId,
        p_billing_period_id: billingPeriodId,
        p_entry_type: input.type,
        p_method: input.method ?? null,
        p_amount_cents: input.amountCents,
        p_occurred_at: input.occurredAt
          ? new Date(input.occurredAt).toISOString()
          : new Date().toISOString(),
        p_reference: input.reference ?? null,
        p_note: input.note ?? null,
        p_source_entry_id: input.sourceEntryId ?? null,
        p_created_by: profileId,
      },
    );
    if (error) throw error;
    let receiptMessage = "";
    if (input.type === "external_payment" && input.sendReceipt && settlementEntryId) {
      const [{ data: school }, { data: account }, { data: period }] = await Promise.all([
        supabase.from("schools").select("name,reply_to_email").eq("id", schoolId).single(),
        supabase.from("billing_accounts").select("billing_contact_person_id").eq("school_id", schoolId).eq("id", billingAccountId).single(),
        supabase.from("billing_periods").select("label,currency").eq("school_id", schoolId).eq("id", billingPeriodId).single(),
      ]);
      const { data: contact } = account?.billing_contact_person_id
        ? await supabase.from("people").select("first_name,last_name,preferred_name,email").eq("school_id", schoolId).eq("id", account.billing_contact_person_id).maybeSingle()
        : { data: null };
      const email = contact?.email?.trim().toLowerCase() ?? "";
      if (!school || !period || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        receiptMessage = " Add a valid payer email before sending a receipt.";
      } else {
        const invoice = await readPreparedInvoice(schoolId, billingAccountId, billingPeriodId);
        const details = await readBillingApprovalEmailDetails(schoolId, billingPeriodId, period.currency);
        if (!invoice || !details) {
          receiptMessage = " The payment was recorded, but the receipt details could not be prepared.";
        } else {
          const money = new Intl.NumberFormat("en-US", { style: "currency", currency: period.currency });
          const paymentDate = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }).format(new Date(input.occurredAt ?? Date.now()));
          let paymentSetupUrl: string | null = null;
          try {
            paymentSetupUrl = await createFamilyCardSetup(schoolId, billingAccountId, profileId, "/portal");
          } catch (setupError) {
            console.info("Receipt sent without optional payment setup link", { settlementEntryId, setupError });
          }
          const message = paymentReceiptEmail({
            schoolName: school.name,
            payerName: `${contact?.preferred_name || contact?.first_name || "there"}${contact?.last_name ? ` ${contact.last_name}` : ""}`,
            periodLabel: period.label,
            amountReceived: money.format(input.amountCents / 100),
            paymentDate,
            paymentMethod: (input.method ?? "outside payment").replaceAll("_", " "),
            remainingBalance: money.format(invoice.outstandingCents / 100),
            paidInFull: invoice.outstandingCents === 0,
            portalUrl: `${appOrigin()}/portal`,
            paymentSetupUrl,
            ...details,
          });
          try {
            await sendResendEmail({
              from: schoolEmailSender(school.name),
              to: email,
              subject: message.subject,
              html: message.html,
              text: message.text,
              replyTo: normalizeReplyTo(school.reply_to_email),
              idempotencyKey: `payment-receipt-${settlementEntryId}`,
            });
            receiptMessage = ` A receipt was emailed to ${email}.`;
          } catch (receiptError) {
            console.error("Outside payment recorded but receipt delivery failed", { settlementEntryId, receiptError });
            receiptMessage = receiptError instanceof ResendUnknownOutcomeError
              ? " Receipt delivery is uncertain; do not send it again yet."
              : " The payment was recorded, but the receipt email was not sent.";
          }
        }
      }
    }
    revalidatePath(`/schools/${schoolId}/families/${billingAccountId}`);
    const message =
      input.type === "external_payment"
        ? `Payment received elsewhere was recorded.${receiptMessage}`
        : input.type === "write_off"
          ? "The balance write-off was recorded."
          : input.type === "external_refund"
            ? "The outside refund was recorded without reopening the invoice balance."
            : "The prior entry was reversed and the amount owed was restored.";
    return { ok: true as const, message };
  } catch (caught) {
    const detail = caught instanceof Error ? caught.message : "";
    const message = detail.includes("active_stripe")
      ? "Cancel the open one-time link or wait for the active Stripe attempt to finish before recording another payment path."
      : detail.includes("amount_exceeds")
        ? "That amount is greater than the remaining invoice balance."
        : detail.includes("write_off_note")
          ? "Add a short reason for the write-off."
          : detail.includes("refund_exceeds")
            ? "That refund is greater than the unrefunded payment."
            : "Nothing changed. Review the amount and try again.";
    return { ok: false as const, message };
  }
}

export async function refundStripeInvoicePayment(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
  paymentAttemptId: string,
  amountCents: number,
  reason: string,
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (
    !profileId ||
    !(await checkSchoolCapability(supabase, schoolId, "school.billing.manage"))
  )
    return {
      ok: false as const,
      message: "You do not have permission to refund this payment.",
    };
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0 || !reason.trim())
    return {
      ok: false as const,
      message: "Enter a refund amount and a reason.",
    };
  const admin = createAdminClient();
  let stage = "rate_limit";
  try {
    await protectServerAction({
      scope: "billing.invoice.refund",
      subject: `actor:${profileId}|school:${schoolId}|attempt:${paymentAttemptId}`,
      limit: 10,
      windowSeconds: 3600,
    });
    stage = "load_payment";
    const { data: attempt, error: attemptError } = await admin
      .from("payment_attempts")
      .select(
        "id,amount_cents,currency,status,provider_charge_id,payment_connection_id",
      )
      .eq("id", paymentAttemptId)
      .eq("school_id", schoolId)
      .eq("billing_account_id", billingAccountId)
      .eq("billing_period_id", billingPeriodId)
      .single();
    if (
      attemptError ||
      !attempt ||
      attempt.status !== "succeeded" ||
      !attempt.provider_charge_id
    )
      throw new Error("refundable_payment_not_found");
    stage = "load_connection";
    const { data: connection, error: connectionError } = await admin
      .from("school_payment_connections")
      .select("provider_account_id")
      .eq("id", attempt.payment_connection_id)
      .single();
    if (connectionError || !connection.provider_account_id)
      throw new Error("stripe_connection_not_found");
    const idempotencyKey = randomUUID();
    stage = "create_refund_record";
    const { data: refund, error: refundError } = await admin
      .from("payment_refunds")
      .insert({
        school_id: schoolId,
        payment_attempt_id: attempt.id,
        amount_cents: amountCents,
        currency: attempt.currency,
        status: "created",
        reason: reason.trim(),
        idempotency_key: idempotencyKey,
        created_by: profileId,
      })
      .select("id")
      .single();
    if (refundError) throw refundError;
    stage = "reserve_refund";
    const { error: reserveError } = await admin
      .from("payment_refunds")
      .update({ status: "submitted" })
      .eq("id", refund.id)
      .eq("status", "created");
    if (reserveError) throw reserveError;
    try {
      stage = "submit_to_stripe";
      const stripeRefund = await getStripe().refunds.create(
        {
          charge: attempt.provider_charge_id,
          amount: amountCents,
          metadata: {
            school_id: schoolId,
            billing_period_id: billingPeriodId,
            payment_refund_id: refund.id,
          },
        },
        {
          stripeAccount: connection.provider_account_id,
          idempotencyKey: `invoice-refund-${refund.id}`,
        },
      );
      const refundStatus = String(stripeRefund.status);
      stage = "record_stripe_result";
      const { error: resultError } = await admin
        .from("payment_refunds")
        .update({
          status:
            refundStatus === "succeeded"
              ? "succeeded"
              : ["failed", "canceled"].includes(refundStatus)
                ? "failed"
                : "submitted",
          provider_refund_id: stripeRefund.id,
          failure_message: ["failed", "canceled"].includes(refundStatus)
            ? "Stripe could not complete this refund."
            : null,
        })
        .eq("id", refund.id);
      if (resultError) throw resultError;
      if (["failed", "canceled"].includes(refundStatus))
        return {
          ok: false as const,
          message:
            "Stripe did not complete the refund. The original payment remains recorded.",
        };
    } catch (error) {
      await admin
        .from("payment_refunds")
        .update({
          status: "failed",
          failure_message:
            error instanceof Error
              ? error.message
              : "Stripe rejected the refund.",
        })
        .eq("id", refund.id);
      throw error;
    }
    revalidatePath(`/schools/${schoolId}/families/${billingAccountId}`);
    return {
      ok: true as const,
      message:
        "The refund was submitted to Stripe. It remains separate from the original invoice balance.",
    };
  } catch (caught) {
    const detail =
      caught instanceof Error
        ? caught.message
        : typeof caught === "object" && caught && "message" in caught
          ? String(caught.message)
          : "unknown";
    const code =
      typeof caught === "object" && caught && "code" in caught
        ? String(caught.code)
        : "none";
    console.error("Invoice refund failed", {
      stage,
      code,
      name: caught instanceof Error ? caught.name : "unknown",
    });
    const message =
      caught instanceof RequestBoundaryError && caught.code === "rate_limited"
        ? `Too many refund attempts were made for this payment. Wait about ${Math.max(1, Math.ceil(caught.retryAfter / 60))} minutes and try again. No money was returned.`
        : detail.includes("Refund total")
          ? "That refund is greater than the amount still refundable from the original Stripe payment. No money was returned."
          : stage === "create_refund_record" || stage === "reserve_refund"
            ? `The refund could not be recorded before contacting Stripe (${stage.replaceAll("_", " ")}${code !== "none" ? ` · ${code}` : ""}). No money was returned.`
            : stage === "submit_to_stripe"
              ? "Stripe did not accept the refund request. The original payment remains unchanged."
              : stage === "record_stripe_result"
                ? "Stripe received the refund, but Common Time could not finish recording it. Do not retry until the Stripe result is reconciled."
                : "The refund could not be prepared from the original payment record.";
    return { ok: false as const, message };
  }
}

function appOrigin() {
  const value = process.env.APP_URL?.trim();
  if (!value)
    throw new Error("Missing required server environment variable: APP_URL");
  return new URL(value).origin;
}

export async function prepareFamilyBillingDraft(
  schoolId: string,
  billingAccountId: string,
  _state: BillingDraftState,
  formData: FormData,
): Promise<BillingDraftState> {
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const month = String(formData.get("month") ?? "");
  if (!/^\d{4}-\d{2}$/.test(month))
    return {
      ok: false,
      message: "Choose a valid invoice month.",
      periodId: null,
      invoice: null,
    };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub)
    return {
      ok: false,
      message: "Sign in again before preparing an invoice.",
      periodId: null,
      invoice: null,
    };

  const existingInvoice = await readEditableInvoiceForMonth(
    schoolId,
    billingAccountId,
    month,
  );
  if (existingInvoice)
    return {
      ok: true,
      message:
        "An unfinished invoice already exists for this payer and month, so it has been opened without changing it.",
      periodId: existingInvoice.id,
      invoice: existingInvoice,
      existing: true,
    };

  const { data: periodId, error } = await supabase.rpc(
    "prepare_family_billing_draft",
    {
      p_school_id: schoolId,
      p_billing_account_id: billingAccountId,
      p_month: `${month}-01`,
    },
  );

  if (error || !periodId) {
    const detail = error?.message ?? "";
    const message =
      detail.includes("lesson_requires_owner_review") ||
      detail.includes("requires_owner_review") ||
      detail.includes("missing_effective_cancellation_policy")
        ? "A lesson needs an accounting decision before this invoice can be prepared."
        : detail.includes("no_unbilled_items_for_month")
          ? "There are no unpaid lessons or other items to invoice for that month. No invoice was created."
          : "The invoice could not be prepared. Nothing was changed.";
    return { ok: false, message, periodId: null, invoice: null };
  }

  const invoice = await readPreparedInvoice(
    schoolId,
    billingAccountId,
    periodId,
  );
  if (!invoice)
    return {
      ok: false,
      message:
        "The invoice was prepared, but its review details could not be loaded. Open the family account before continuing.",
      periodId,
      invoice: null,
    };

  revalidatePath(path);
  return {
    ok: true,
    message: "Invoice prepared. Review each included item before locking it.",
    periodId,
    invoice,
  };
}

export async function prepareEmptyFamilyBillingDraft(
  schoolId: string,
  billingAccountId: string,
  formData: FormData,
): Promise<BillingDraftState> {
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const month = String(formData.get("month") ?? "");
  if (!/^\d{4}-\d{2}$/.test(month))
    return {
      ok: false,
      message: "Choose a valid invoice month.",
      periodId: null,
      invoice: null,
    };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub)
    return {
      ok: false,
      message: "Sign in again before preparing an invoice.",
      periodId: null,
      invoice: null,
    };

  const existingInvoice = await readEditableInvoiceForMonth(
    schoolId,
    billingAccountId,
    month,
  );
  if (existingInvoice)
    return {
      ok: true,
      message: "An unfinished invoice already exists for this payer and month.",
      periodId: existingInvoice.id,
      invoice: existingInvoice,
      existing: true,
    };

  const { data: periodId, error } = await supabase.rpc(
    "create_empty_family_billing_draft",
    {
      p_school_id: schoolId,
      p_billing_account_id: billingAccountId,
      p_month: `${month}-01`,
    },
  );

  if (error || !periodId) {
    if (error?.message.includes("editable_invoice_already_exists")) {
      const invoice = await readEditableInvoiceForMonth(
        schoolId,
        billingAccountId,
        month,
      );
      if (invoice)
        return {
          ok: true,
          message:
            "An unfinished invoice already exists for this payer and month.",
          periodId: invoice.id,
          invoice,
          existing: true,
        };
    }
    const message =
      "The empty invoice could not be prepared. Nothing was changed.";
    return { ok: false, message, periodId: null, invoice: null };
  }

  const invoice = await readPreparedInvoice(
    schoolId,
    billingAccountId,
    periodId,
  );
  if (!invoice)
    return {
      ok: false,
      message:
        "The empty invoice was created, but its review details could not be loaded.",
      periodId,
      invoice: null,
    };

  revalidatePath(path);
  return {
    ok: true,
    message:
      "Empty invoice created. Add only the lessons or adjustments you want, then lock the exact amount.",
    periodId,
    invoice,
  };
}

export async function removeLineFromInvoice(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
  lineItemId: string,
  _state: BillingLineDeferState,
  formData: FormData,
): Promise<BillingLineDeferState> {
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub)
    return {
      ok: false,
      message: "Sign in again before changing this invoice.",
    };
  const reason = String(formData.get("reason") ?? "").trim();
  const { error } = await supabase.rpc("remove_source_from_billing_draft", {
    p_school_id: schoolId,
    p_billing_period_id: billingPeriodId,
    p_line_item_id: lineItemId,
    p_reason: reason || undefined,
  });
  if (error)
    return {
      ok: false,
      message:
        "That item could not be removed. Refresh and confirm the invoice is still editable.",
    };
  revalidatePath(path);
  return {
    ok: true,
    message:
      "Removed from this invoice. It remains unpaid and can be included on a later invoice.",
  };
}

export async function lockFamilyBillingPeriod(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub)
    return { ok: false, message: "Sign in again before locking this draft." };

  const { data, error } = await supabase.rpc("lock_family_billing_period", {
    p_school_id: schoolId,
    p_billing_period_id: billingPeriodId,
  });
  if (error || !data) {
    console.error("Billing period lock failed", {
      schoolId,
      billingAccountId,
      billingPeriodId,
      code: error?.code,
      message: error?.message,
      details: error?.details,
      hint: error?.hint,
    });
    const detail = error?.message ?? "";
    const message = detail.includes("positive line items")
      ? "This invoice has no positive charge to lock. Add or restore at least one charge, then try again."
      : detail.includes("invoice_source_already_allocated")
        ? "One of these lessons is already locked on another invoice. Reload this invoice to remove the duplicate before trying again."
        : detail.includes("billing_period_is_not_lockable")
          ? "This invoice changed after it was opened. Reload it to see its current status."
          : detail.includes("not_authorized")
            ? "Your account cannot lock invoices for this school. Ask the owner to review your billing access."
            : detail.includes("billing_period_not_found")
              ? "This invoice no longer exists. Close this window and reopen the family’s invoices."
              : "The invoice could not be locked. Reload it and try once more; if it still fails, contact Common Time support with this invoice open.";
    return { ok: false, message };
  }

  revalidatePath(`/schools/${schoolId}/families/${billingAccountId}`);
  return {
    ok: true,
    message: "Amount locked. Lesson lines can no longer change.",
  };
}

export async function setInvoiceCollectionMethod(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
  method: "stripe_or_outside" | "outside_only",
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub)
    return { ok: false, message: "Sign in again before changing collection." };
  if (
    !(await checkSchoolCapability(supabase, schoolId, "school.billing.manage"))
  )
    return {
      ok: false,
      message: "You do not have permission to change this invoice.",
    };
  const { error } = await supabase.rpc("set_invoice_collection_method", {
    p_school_id: schoolId,
    p_billing_period_id: billingPeriodId,
    p_collection_method: method,
  });
  if (error)
    return {
      ok: false,
      message: error.message.includes("invoice_is_not_editable")
        ? "This invoice is already locked, so its collection method cannot change."
        : "The collection method could not be changed.",
    };
  revalidatePath(`/schools/${schoolId}/families/${billingAccountId}`);
  revalidatePath(`/schools/${schoolId}/invoices`);
  return {
    ok: true,
    message:
      method === "outside_only"
        ? "This invoice will be resolved outside Stripe."
        : "This invoice may be collected through Stripe or elsewhere.",
  };
}

export async function unlockUnsubmittedBillingPeriod(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
) {
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect(`/login?next=${path}`);
  const { error } = await supabase.rpc("unlock_unsubmitted_billing_period", {
    p_billing_period_id: billingPeriodId,
    p_school_id: schoolId,
  });
  if (error) {
    const message = error.message.includes("replacement_flow")
      ? "An approval link already exists. Use the replacement flow so the old link is cancelled safely."
      : "This amount could not be unlocked. Nothing changed.";
    return { ok: false, message };
  }
  revalidatePath(path);
  return {
    ok: true,
    message: "Amount unlocked. Review or adjust it, then lock the new total.",
  };
}

export async function reviseSubmittedBillingPeriod(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
) {
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect(`/login?next=${path}`);
  const { error } = await supabase.rpc("revise_submitted_billing_period", {
    p_billing_period_id: billingPeriodId,
    p_school_id: schoolId,
  });
  if (error)
    return {
      ok: false,
      message:
        "The pending request could not be cancelled. The statement remains unchanged.",
    };
  revalidatePath(path);
  return {
    ok: true,
    message:
      "Pending link cancelled. The statement is back in review and can be corrected safely.",
  };
}

export async function addBillingAdjustment(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
  _previous: BillingAdjustmentState,
  formData: FormData,
): Promise<BillingAdjustmentState> {
  void _previous;
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const amountText = String(formData.get("amount") ?? "").trim();
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(amountText))
    return {
      ok: false,
      message:
        "Enter a positive dollar amount with no more than two decimal places.",
    };
  const amountCents = Math.round(Number(amountText) * 100);
  const kind = String(formData.get("kind") ?? "");
  const category = String(formData.get("category") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  if (!["charge", "credit"].includes(kind) || !category || !description)
    return {
      ok: false,
      message:
        "Choose charge or credit, select a category, and explain the adjustment.",
    };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect(`/login?next=${path}`);
  const { error } = await supabase.rpc("add_billing_adjustment", {
    p_amount_cents: amountCents,
    p_billing_period_id: billingPeriodId,
    p_category: category,
    p_description: description,
    p_kind: kind,
    p_school_id: schoolId,
  });
  if (error) {
    const message = error.message.includes("not_editable")
      ? "This amount has already been locked. Start a revision before changing it."
      : "The adjustment could not be saved. The billing total is unchanged.";
    return { ok: false, message };
  }
  revalidatePath(path);
  return {
    ok: true,
    message: `${kind === "credit" ? "Credit" : "Charge"} added to the billing ledger.`,
  };
}

export async function addOutstandingLessonToInvoice(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
  _previous: BillingLessonAddState,
  formData: FormData,
): Promise<BillingLessonAddState> {
  void _previous;
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const lessonEventId = String(formData.get("lesson_event_id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(lessonEventId))
    return { ok: false, message: "Choose an outstanding lesson." };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect(`/login?next=${path}`);
  const { error } = await supabase.rpc(
    "add_outstanding_lesson_to_billing_draft",
    {
      p_school_id: schoolId,
      p_billing_period_id: billingPeriodId,
      p_lesson_event_id: lessonEventId,
    },
  );
  if (error) {
    const message = error.message.includes("not_editable")
      ? "This invoice is no longer editable."
      : error.message.includes("already")
        ? "That lesson is already paid, allocated, or present on an invoice."
        : error.message.includes("not_ready")
          ? "That lesson is not ready to bill yet."
          : "The lesson could not be added. The invoice total is unchanged.";
    return { ok: false, message };
  }
  revalidatePath(path);
  return {
    ok: true,
    message:
      "Outstanding lesson added using its saved price and accounting terms.",
  };
}

export async function removeBillingAdjustment(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
  adjustmentId: string,
) {
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect(`/login?next=${path}`);
  const { error } = await supabase.rpc("remove_billing_adjustment", {
    p_adjustment_id: adjustmentId,
    p_billing_period_id: billingPeriodId,
    p_school_id: schoolId,
  });
  if (error)
    return {
      ok: false,
      message:
        "This adjustment could not be removed. The billing total is unchanged.",
    };
  revalidatePath(path);
  return { ok: true, message: "Adjustment removed from the billing ledger." };
}

export async function sendBillingApprovalSms(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
  _previous: BillingApprovalSmsState,
): Promise<BillingApprovalSmsState> {
  void _previous;
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId) redirect(`/login?next=${path}`);

  const [{ data: school }, { data: account }, { data: period }, canManage] =
    await Promise.all([
      supabase
        .from("schools")
        .select("name,timezone")
        .eq("id", schoolId)
        .maybeSingle(),
      supabase
        .from("billing_accounts")
        .select("billing_contact_person_id")
        .eq("school_id", schoolId)
        .eq("id", billingAccountId)
        .maybeSingle(),
      supabase
        .from("billing_periods")
        .select("label, amount_due_cents, currency, status")
        .eq("school_id", schoolId)
        .eq("billing_account_id", billingAccountId)
        .eq("id", billingPeriodId)
        .maybeSingle(),
      checkSchoolCapability(supabase, schoolId, "school.billing.manage"),
    ]);
  if (!canManage || !school || !account || !period) {
    return {
      ok: false,
      message: "You do not have permission to send this approval request.",
    };
  }
  if (
    !["locked", "approval_pending"].includes(period.status) ||
    period.amount_due_cents <= 0
  ) {
    return {
      ok: false,
      message: "Lock a positive billing amount before requesting approval.",
    };
  }

  const { data: contact } = await supabase
    .from("people")
    .select("phone")
    .eq("school_id", schoolId)
    .eq("id", account.billing_contact_person_id)
    .maybeSingle();
  const phone = normalizeE164(contact?.phone ?? "");
  if (!phone)
    return {
      ok: false,
      message: "Add a valid mobile number to the primary payer first.",
    };

  const admin = createAdminClient();
  const { data: consentState, error: consentError } = await admin.rpc(
    "get_sms_consent_state",
    {
      p_phone_e164: phone,
      p_school_name: school.name,
    },
  );
  if (consentError || consentState !== "opted_in") {
    const message =
      consentState === "opted_out"
        ? "This payer opted out. They must text START before another message can be sent."
        : "This payer has not completed the SMS consent form for this school.";
    return { ok: false, message };
  }

  const rawToken = randomBytes(32).toString("base64url");
  const approvalUrl = `${appOrigin()}/approve/${rawToken}`;
  const amount = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: period.currency,
  }).format(period.amount_due_cents / 100);
  const body = `${school.name}: Review and approve ${period.label} lesson charges (${amount}): ${approvalUrl} Approval does not charge your card. Common Time links only use app.commontime.studio. Never enter a card number from a text link. Reply STOP to opt out, HELP for help.`;
  const hash = (value: string) =>
    createHash("sha256").update(value).digest("hex");
  const messagingServiceSid = getTwilioMessagingServiceSid();
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

  const { data: prepared, error: prepareError } = await supabase
    .rpc("create_billing_approval_sms_delivery", {
      p_body_sha256: hash(body),
      p_billing_period_id: billingPeriodId,
      p_expires_at: expiresAt,
      p_messaging_service_sid: messagingServiceSid,
      p_recipient_phone_e164: phone,
      p_school_id: schoolId,
      p_token_hash: hash(rawToken),
    })
    .maybeSingle();
  if (prepareError || !prepared) {
    return {
      ok: false,
      message: "The approval request could not be prepared. No text was sent.",
    };
  }
  await addLessonTimingToApprovalSnapshot(
    schoolId,
    billingPeriodId,
    prepared.approval_request_id,
    school.timezone,
  );

  try {
    const message = await sendTwilioMessage({ to: phone, body });
    const { error: completionError } = await admin.rpc(
      "complete_sms_provider_submission",
      {
        p_delivery_id: prepared.sms_delivery_id,
        p_provider_error_code: message.errorCode ?? undefined,
        p_provider_error_message: message.errorMessage ?? undefined,
        p_provider_message_sid: message.sid,
        p_provider_status: message.status,
      },
    );
    if (completionError) {
      console.error(
        "Twilio accepted a message but local reconciliation failed",
        { deliveryId: prepared.sms_delivery_id, code: completionError.code },
      );
      return {
        ok: false,
        message:
          "Twilio accepted the text, but its local status needs reconciliation. Do not resend yet.",
      };
    }
  } catch (error) {
    const providerError = error instanceof TwilioRequestError ? error : null;
    await admin.rpc("fail_sms_provider_submission", {
      p_delivery_id: prepared.sms_delivery_id,
      p_provider_error_code: providerError?.code ?? undefined,
      p_provider_error_message:
        providerError?.message ?? "Provider request failed.",
    });
    return {
      ok: false,
      message:
        "Twilio did not accept the text. The failed attempt was recorded and can be retried.",
    };
  }

  revalidatePath(path);
  return {
    ok: true,
    message: `Approval request sent to the payer’s phone ending in ${phone.slice(-4)}.`,
  };
}

export async function sendBillingApprovalEmail(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
  _previous: BillingApprovalEmailState,
): Promise<BillingApprovalEmailState> {
  void _previous;
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId) redirect(`/login?next=${path}`);

  const [{ data: school }, { data: account }, { data: period }, canManage] =
    await Promise.all([
      supabase
        .from("schools")
        .select("name,reply_to_email,timezone")
        .eq("id", schoolId)
        .maybeSingle(),
      supabase
        .from("billing_accounts")
        .select("billing_contact_person_id")
        .eq("school_id", schoolId)
        .eq("id", billingAccountId)
        .maybeSingle(),
      supabase
        .from("billing_periods")
        .select("label, amount_due_cents, currency, status")
        .eq("school_id", schoolId)
        .eq("billing_account_id", billingAccountId)
        .eq("id", billingPeriodId)
        .maybeSingle(),
      checkSchoolCapability(supabase, schoolId, "school.billing.manage"),
    ]);
  if (!canManage || !school || !account || !period) {
    return {
      ok: false,
      message: "You do not have permission to send this approval request.",
    };
  }
  if (
    !["locked", "approval_pending"].includes(period.status) ||
    period.amount_due_cents <= 0
  ) {
    return {
      ok: false,
      message: "Lock a positive billing amount before requesting approval.",
    };
  }
  const { data: contact } = await supabase
    .from("people")
    .select("first_name, last_name, preferred_name, email")
    .eq("school_id", schoolId)
    .eq("id", account.billing_contact_person_id)
    .maybeSingle();
  const email = contact?.email?.trim().toLowerCase() ?? "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 320) {
    return {
      ok: false,
      message: "Add a valid email address to the primary payer first.",
    };
  }

  const invoiceDetails = await readBillingApprovalEmailDetails(
    schoolId,
    billingPeriodId,
    period.currency,
  );
  if (!invoiceDetails)
    return {
      ok: false,
      message:
        "The itemized invoice could not be loaded, so no approval email was sent.",
    };

  const rawToken = randomBytes(32).toString("base64url");
  const approvalUrl = `${appOrigin()}/approve/${rawToken}`;
  const amount = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: period.currency,
  }).format(period.amount_due_cents / 100);
  const payerName = `${contact?.preferred_name || contact?.first_name || "there"}${contact?.last_name ? ` ${contact.last_name}` : ""}`;
  const message = billingApprovalEmail({
    schoolName: school.name,
    payerName,
    periodLabel: period.label,
    amount,
    approvalUrl,
    ...invoiceDetails,
  });
  const from = schoolEmailSender(school.name);
  const hash = (value: string) =>
    createHash("sha256").update(value).digest("hex");
  const expiresAt = new Date(
    Date.now() + 7 * 24 * 60 * 60 * 1000 - 60_000,
  ).toISOString();
  const { data: prepared, error: prepareError } = await supabase
    .rpc("create_billing_approval_email_delivery", {
      p_body_sha256: hash(`${message.text}\n${message.html}`),
      p_billing_period_id: billingPeriodId,
      p_expires_at: expiresAt,
      p_from_address: from,
      p_recipient_email: email,
      p_school_id: schoolId,
      p_subject: message.subject,
      p_token_hash: hash(rawToken),
    })
    .maybeSingle();
  if (prepareError || !prepared) {
    const suppressed = prepareError?.message.includes("recipient_suppressed");
    return {
      ok: false,
      message: suppressed
        ? "Email is paused for this payer after a permanent delivery problem or complaint. Confirm a different address before sending."
        : "The approval request could not be prepared. No email was sent.",
    };
  }

  await addLessonTimingToApprovalSnapshot(
    schoolId,
    billingPeriodId,
    prepared.approval_request_id,
    school.timezone,
  );

  const admin = createAdminClient();
  try {
    const sent = await sendResendEmail({
      from,
      to: email,
      subject: message.subject,
      html: message.html,
      text: message.text,
      replyTo: normalizeReplyTo(school.reply_to_email),
      idempotencyKey: prepared.idempotency_key,
    });
    const { error: completionError } = await admin.rpc(
      "complete_email_provider_submission",
      {
        p_delivery_id: prepared.email_delivery_id,
        p_provider_email_id: sent.id,
      },
    );
    if (completionError) {
      console.error(
        "Resend accepted an email but local reconciliation failed",
        { deliveryId: prepared.email_delivery_id, code: completionError.code },
      );
      return {
        ok: false,
        message:
          "Resend accepted the email, but its local status needs reconciliation. Do not resend yet.",
      };
    }
  } catch (error) {
    const providerError = error instanceof ResendRequestError ? error : null;
    const policyError =
      error instanceof EmailDeliveryPolicyError ? error : null;
    await admin.rpc("fail_email_provider_submission", {
      p_delivery_id: prepared.email_delivery_id,
      p_provider_error_code:
        providerError?.code ??
        (providerError?.status
          ? String(providerError.status)
          : policyError?.code),
      p_provider_error_message:
        providerError?.message ??
        policyError?.message ??
        "Provider request failed.",
    });
    if (policyError?.code === "recipient_not_allowlisted")
      return {
        ok: false,
        message:
          "This payer email is not enabled for staging delivery. Use an approved test recipient, then send to the updated payer email.",
      };
    return {
      ok: false,
      message:
        "Resend did not accept the email. The failed attempt was recorded and can be retried.",
    };
  }

  revalidatePath(path);
  return { ok: true, message: `Approval request sent to ${email}.` };
}

export async function sendBillingStatementNotice(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
  _previous: BillingStatementNoticeState,
): Promise<BillingStatementNoticeState> {
  void _previous;
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect(`/login?next=${path}`);
  try {
    await protectServerAction({
      scope: "billing.statement_notice.send",
      subject: `actor:${auth.claims.sub}|school:${schoolId}|period:${billingPeriodId}`,
      limit: 5,
      windowSeconds: 3600,
    });
  } catch (caught) {
    return {
      ok: false,
      message:
        caught instanceof RequestBoundaryError && caught.code === "rate_limited"
          ? "Too many statement emails were requested. Wait before trying again."
          : "This request could not be validated. Reload and try again.",
    };
  }

  const [{ data: school }, { data: period }, { data: readiness }, canManage] =
    await Promise.all([
      supabase
        .from("schools")
        .select("name,reply_to_email")
        .eq("id", schoolId)
        .maybeSingle(),
      supabase
        .from("billing_periods")
        .select("label,amount_due_cents,currency")
        .eq("school_id", schoolId)
        .eq("billing_account_id", billingAccountId)
        .eq("id", billingPeriodId)
        .maybeSingle(),
      supabase
        .rpc("get_billing_collection_readiness", {
          p_school_id: schoolId,
          p_billing_period_id: billingPeriodId,
        })
        .maybeSingle(),
      checkSchoolCapability(supabase, schoolId, "school.billing.manage"),
    ]);
  if (
    !canManage ||
    !school ||
    !period ||
    !readiness ||
    !["notice_required", "notice_failed"].includes(readiness.readiness)
  ) {
    return {
      ok: false,
      message:
        "This statement is not eligible for an automatic-payment notice.",
    };
  }

  const amount = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: period.currency,
  }).format(period.amount_due_cents / 100);
  const message = billingStatementNoticeEmail({
    schoolName: school.name,
    periodLabel: period.label,
    amount,
    noticeDays: readiness.advance_notice_days!,
    portalUrl: `${appOrigin()}/portal`,
  });
  const from = schoolEmailSender(school.name);
  const bodyHash = createHash("sha256")
    .update(`${message.text}\n${message.html}`)
    .digest("hex");
  const { data: prepared, error: prepareError } = await supabase
    .rpc("prepare_billing_statement_notice", {
      p_school_id: schoolId,
      p_billing_period_id: billingPeriodId,
      p_from_address: from,
      p_subject: message.subject,
      p_body_sha256: bodyHash,
    })
    .maybeSingle();
  if (prepareError || !prepared)
    return {
      ok: false,
      message: prepareError?.message.includes("recipient_suppressed")
        ? "Email is paused after a permanent delivery problem or complaint. Confirm a different payer address first."
        : "The statement notice could not be prepared. No email was sent.",
    };

  const admin = createAdminClient();
  try {
    const sent = await sendResendEmail({
      from,
      to: prepared.recipient_email,
      subject: message.subject,
      html: message.html,
      text: message.text,
      replyTo: normalizeReplyTo(school.reply_to_email),
      idempotencyKey: prepared.idempotency_key,
      messageKind: "billing_statement_notice",
    });
    const { error } = await admin.rpc(
      "complete_billing_statement_notice_submission",
      {
        p_delivery_id: prepared.notice_delivery_id,
        p_provider_email_id: sent.id,
      },
    );
    if (error)
      return {
        ok: false,
        message:
          "Resend accepted the statement, but local reconciliation needs attention. Do not send it again yet.",
      };
  } catch (error) {
    if (error instanceof ResendUnknownOutcomeError) {
      const { error: markError } = await admin.rpc(
        "mark_billing_statement_notice_reconciliation_required",
        { p_delivery_id: prepared.notice_delivery_id },
      );
      if (markError)
        console.error(
          "Statement notice unknown outcome could not be recorded",
          { deliveryId: prepared.notice_delivery_id, code: markError.code },
        );
      return {
        ok: false,
        message:
          "The email provider did not confirm whether it accepted the statement. Do not retry yet; delivery reconciliation is required.",
      };
    }
    const providerError = error instanceof ResendRequestError ? error : null;
    await admin.rpc("fail_billing_statement_notice_submission", {
      p_delivery_id: prepared.notice_delivery_id,
      p_code: providerError?.code ?? undefined,
    });
    return {
      ok: false,
      message:
        "Resend did not accept the statement email. The failed attempt was recorded and can be retried.",
    };
  }
  revalidatePath(path);
  return {
    ok: true,
    message: `Statement notice accepted for ${prepared.recipient_email}. Collection remains blocked until verified delivery and the notice period both complete.`,
  };
}

export async function retryBillingApprovalEmail(
  schoolId: string,
  billingAccountId: string,
  billingPeriodId: string,
  _previous: BillingApprovalEmailState,
): Promise<BillingApprovalEmailState> {
  void _previous;
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId) redirect(`/login?next=${path}`);

  const [{ data: school }, { data: account }, { data: request }, canManage] =
    await Promise.all([
      supabase
        .from("schools")
        .select("name,reply_to_email")
        .eq("id", schoolId)
        .maybeSingle(),
      supabase
        .from("billing_accounts")
        .select("billing_contact_person_id")
        .eq("school_id", schoolId)
        .eq("id", billingAccountId)
        .maybeSingle(),
      supabase
        .from("billing_approval_requests")
        .select("id, period_label, amount_cents, currency, approval_status")
        .eq("school_id", schoolId)
        .eq("billing_account_id", billingAccountId)
        .eq("billing_period_id", billingPeriodId)
        .order("request_version", { ascending: false })
        .limit(1)
        .maybeSingle(),
      checkSchoolCapability(supabase, schoolId, "school.billing.manage"),
    ]);
  if (!canManage || !school || !account || !request) {
    return {
      ok: false,
      message: "You do not have permission to retry this approval email.",
    };
  }
  if (request.approval_status !== "pending")
    return {
      ok: false,
      message: "This approval request is no longer pending.",
    };

  const [{ data: contact }, { data: priorDelivery }] = await Promise.all([
    supabase
      .from("people")
      .select("first_name, last_name, preferred_name")
      .eq("school_id", schoolId)
      .eq("id", account.billing_contact_person_id)
      .maybeSingle(),
    supabase
      .from("email_deliveries")
      .select("recipient_email")
      .eq("school_id", schoolId)
      .eq("approval_request_id", request.id)
      .order("attempt_number", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (!priorDelivery)
    return {
      ok: false,
      message: "The failed email attempt could not be found.",
    };

  const invoiceDetails = await readBillingApprovalEmailDetails(
    schoolId,
    billingPeriodId,
    request.currency,
  );
  if (!invoiceDetails)
    return {
      ok: false,
      message:
        "The itemized invoice could not be loaded, so the approval email was not retried.",
    };

  const rawToken = randomBytes(32).toString("base64url");
  const approvalUrl = `${appOrigin()}/approve/${rawToken}`;
  const amount = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: request.currency,
  }).format(request.amount_cents / 100);
  const payerName = `${contact?.preferred_name || contact?.first_name || "there"}${contact?.last_name ? ` ${contact.last_name}` : ""}`;
  const message = billingApprovalEmail({
    schoolName: school.name,
    payerName,
    periodLabel: request.period_label,
    amount,
    approvalUrl,
    ...invoiceDetails,
  });
  const hash = (value: string) =>
    createHash("sha256").update(value).digest("hex");
  const expiresAt = new Date(
    Date.now() + 7 * 24 * 60 * 60 * 1000 - 60_000,
  ).toISOString();
  const { data: prepared, error: prepareError } = await supabase
    .rpc("retry_billing_approval_email_delivery", {
      p_approval_request_id: request.id,
      p_body_sha256: hash(`${message.text}\n${message.html}`),
      p_expires_at: expiresAt,
      p_school_id: schoolId,
      p_token_hash: hash(rawToken),
    })
    .maybeSingle();
  if (prepareError || !prepared)
    return {
      ok: false,
      message: prepareError?.message.includes("recipient_suppressed")
        ? "Email is paused for this payer after a permanent delivery problem or complaint."
        : "This failed email is no longer eligible for retry.",
    };

  const admin = createAdminClient();
  try {
    const sent = await sendResendEmail({
      from: prepared.from_address,
      to: prepared.recipient_email,
      subject: prepared.subject,
      html: message.html,
      text: message.text,
      replyTo: normalizeReplyTo(school.reply_to_email),
      idempotencyKey: prepared.idempotency_key,
    });
    const { error } = await admin.rpc("complete_email_provider_submission", {
      p_delivery_id: prepared.email_delivery_id,
      p_provider_email_id: sent.id,
    });
    if (error)
      return {
        ok: false,
        message:
          "Resend accepted the retry, but local reconciliation failed. Do not retry again yet.",
      };
  } catch (error) {
    const providerError = error instanceof ResendRequestError ? error : null;
    const policyError =
      error instanceof EmailDeliveryPolicyError ? error : null;
    await admin.rpc("fail_email_provider_submission", {
      p_delivery_id: prepared.email_delivery_id,
      p_provider_error_code:
        providerError?.code ??
        (providerError?.status
          ? String(providerError.status)
          : policyError?.code),
      p_provider_error_message:
        providerError?.message ??
        policyError?.message ??
        (error instanceof Error ? error.message : "Provider request failed."),
    });
    if (policyError?.code === "recipient_not_allowlisted")
      return {
        ok: false,
        message:
          "This payer email is not included in the staging email allowlist. Add it and redeploy before trying again.",
      };
    if (error instanceof Error && error.message.includes("RESEND_API_KEY"))
      return {
        ok: false,
        message:
          "Staging email delivery is not configured. Add a staging RESEND_API_KEY and redeploy before trying again.",
      };
    if (providerError?.status === 401 || providerError?.status === 403)
      return {
        ok: false,
        message:
          "Resend rejected the staging API key or its sending permission. Check the staging RESEND_API_KEY and redeploy.",
      };
    if (providerError?.status === 422)
      return {
        ok: false,
        message: `Resend rejected the email configuration${providerError.code ? ` (${providerError.code})` : ""}. Check that notifications.commontime.studio is verified for the staging Resend account.`,
      };
    if (providerError?.status === 429)
      return {
        ok: false,
        message:
          "Resend temporarily rate-limited this email. Wait a moment, then try again.",
      };
    return {
      ok: false,
      message:
        "Resend did not accept the retry. The approval request remains pending and can be retried again.",
    };
  }
  revalidatePath(path);
  return {
    ok: true,
    message: `The same approval request was emailed again to ${priorDelivery.recipient_email}.`,
  };
}

export async function updateBillingContactPhone(
  schoolId: string,
  billingAccountId: string,
  _previous: BillingContactPhoneState,
  formData: FormData,
): Promise<BillingContactPhoneState> {
  void _previous;
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const phone = normalizeE164(String(formData.get("phone") ?? ""));
  if (!phone)
    return {
      ok: false,
      message:
        "Enter a valid mobile number, including country code when outside the US.",
    };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId) redirect(`/login?next=${path}`);
  const [{ data: account }, canManage] = await Promise.all([
    supabase
      .from("billing_accounts")
      .select("billing_contact_person_id")
      .eq("school_id", schoolId)
      .eq("id", billingAccountId)
      .maybeSingle(),
    checkSchoolCapability(supabase, schoolId, "school.billing.manage"),
  ]);
  if (!canManage || !account) {
    return {
      ok: false,
      message: "You do not have permission to update this payer.",
    };
  }

  const { error } = await supabase
    .from("people")
    .update({ phone })
    .eq("school_id", schoolId)
    .eq("id", account.billing_contact_person_id);
  if (error)
    return {
      ok: false,
      message: "The phone number could not be saved. Nothing changed.",
    };
  revalidatePath(path);
  return {
    ok: true,
    message: `Mobile number saved ending in ${phone.slice(-4)}.`,
  };
}

export async function updateBillingContactEmail(
  schoolId: string,
  billingAccountId: string,
  _previous: BillingContactEmailState,
  formData: FormData,
): Promise<BillingContactEmailState> {
  void _previous;
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 320)
    return { ok: false, message: "Enter a valid payer email address." };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId) redirect(`/login?next=${path}`);
  const [{ data: account }, canManage] = await Promise.all([
    supabase
      .from("billing_accounts")
      .select("id")
      .eq("school_id", schoolId)
      .eq("id", billingAccountId)
      .maybeSingle(),
    checkSchoolCapability(supabase, schoolId, "school.billing.manage"),
  ]);
  if (!canManage || !account) {
    return {
      ok: false,
      message: "You do not have permission to update this payer.",
    };
  }

  try {
    await ensurePortalAuthIdentity(email);
  } catch {
    return {
      ok: false,
      message:
        "The payer portal identity could not be prepared, so the email was not changed. Try again shortly.",
    };
  }

  const { data: cancelledCount, error } = await supabase.rpc(
    "update_billing_contact_email",
    {
      p_billing_account_id: billingAccountId,
      p_email: email,
      p_school_id: schoolId,
    },
  );
  if (error?.message.includes("duplicate_payer_email")) {
    return {
      ok: false,
      message:
        "This email already belongs to another family account at this school. Open that family to add the student there, or use a different email.",
    };
  }
  if (error)
    return {
      ok: false,
      message: "The email address could not be saved. Nothing changed.",
    };
  revalidatePath(path);
  return {
    ok: true,
    message: cancelledCount
      ? `Payer email saved as ${email}. ${cancelledCount} pending approval ${cancelledCount === 1 ? "link was" : "links were"} invalidated; send again to the new address.`
      : `Payer email saved as ${email}.`,
  };
}

export async function generateFamilyCardSetupLink(
  schoolId: string,
  billingAccountId: string,
  previous: CardSetupLinkState,
): Promise<CardSetupLinkState> {
  void previous;
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId) redirect(`/login?next=${path}`);

  if (
    !(await checkSchoolCapability(supabase, schoolId, "school.billing.manage"))
  ) {
    return {
      url: null,
      error: "You do not have permission to create a setup link.",
      recovery: null,
    };
  }

  try {
    const url = await createFamilyCardSetup(
      schoolId,
      billingAccountId,
      profileId,
    );
    return { url, error: null, recovery: null };
  } catch (setupError) {
    console.error("Family card setup could not start", setupError);
    if (setupError instanceof CardSetupWorkflowError) {
      const messages: Record<CardSetupWorkflowError["stage"], string> = {
        school_record:
          "The school record could not be loaded for card setup. Nothing was sent to Stripe.",
        billing_account_record:
          "This family billing account could not be loaded for card setup. Nothing was sent to Stripe.",
        billing_account_inactive:
          "This family billing account is not active. Reactivate it before creating a card-setup link.",
        connection_record:
          "No Stripe connection matching this deployment’s test/live mode was found for the school.",
        connection_not_ready:
          "The matching Stripe connection is not fully enabled for payments yet.",
        method_limit:
          "This family already has three active payment methods. Remove one before adding another.",
        contact:
          "The primary payer record could not be loaded. Check the family’s payer details and try again.",
        customer:
          "Stripe could not prepare this payer’s customer record. Check the staging Stripe connection and key.",
        customer_record:
          "Stripe prepared the payer, but Common Time could not save the customer binding. Nothing was sent to the payer.",
        setup_record:
          "Common Time could not record the card-setup request. Nothing was sent to Stripe Checkout.",
        authorization_record:
          "Common Time could not prepare the optional automatic-payment authorization. Nothing was sent to Stripe Checkout.",
        audit:
          "Card setup stopped because its required audit record could not be saved.",
        checkout:
          "Stripe rejected the secure card-setup session. Check the staging Stripe logs for the matching Checkout request.",
        checkout_record:
          "Stripe created the setup session, but Common Time could not save it. Do not retry until the failed setup record is reviewed.",
      };
      return {
        url: null,
        error: messages[setupError.stage],
        recovery:
          setupError.stage === "connection_record" ||
          setupError.stage === "connection_not_ready"
            ? "payments"
            : null,
      };
    }
    const message = setupError instanceof Error ? setupError.message : "";
    if (
      message.includes("STRIPE_SECRET_KEY") ||
      message.includes("STRIPE_MODE")
    )
      return {
        url: null,
        error:
          "The staging Stripe key or mode is missing or mismatched. No card information was collected.",
        recovery: "payments",
      };
    return {
      url: null,
      error:
        "Secure card setup could not start. No card information was collected.",
      recovery: null,
    };
  }
}

export async function generateAutomaticPaymentRequestLink(
  schoolId: string,
  billingAccountId: string,
  previous: AutomaticPaymentRequestState,
): Promise<AutomaticPaymentRequestState> {
  void previous;
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId) redirect(`/login?next=${path}`);
  if (
    !(await checkSchoolCapability(supabase, schoolId, "school.billing.manage"))
  )
    return {
      url: null,
      error:
        "You do not have permission to request automatic payment authorization.",
    };
  const [{ data: account }, { data: method }] = await Promise.all([
    supabase
      .from("billing_accounts")
      .select("id")
      .eq("school_id", schoolId)
      .eq("id", billingAccountId)
      .eq("status", "active")
      .maybeSingle(),
    supabase
      .from("billing_payment_methods")
      .select("id")
      .eq("school_id", schoolId)
      .eq("billing_account_id", billingAccountId)
      .eq("status", "active")
      .eq("is_default", true)
      .maybeSingle(),
  ]);
  if (!account)
    return { url: null, error: "This family account is not active." };
  if (!method)
    return {
      url: null,
      error:
        "Save a payment method before requesting automatic payment authorization.",
    };
  const rawToken = randomBytes(32).toString("base64url");
  const admin = createAdminClient();
  await admin
    .from("automatic_payment_authorization_requests")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
    .eq("school_id", schoolId)
    .eq("billing_account_id", billingAccountId)
    .eq("status", "pending");
  const { error } = await admin
    .from("automatic_payment_authorization_requests")
    .insert({
      school_id: schoolId,
      billing_account_id: billingAccountId,
      token_hash: createHash("sha256").update(rawToken).digest("hex"),
      expires_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      created_by: profileId,
    });
  if (error)
    return {
      url: null,
      error:
        "The automatic-payment request could not be prepared. Nothing was sent.",
    };
  return { url: `${appOrigin()}/automatic-payment/${rawToken}`, error: null };
}

export async function setDefaultFamilyPaymentMethod(
  schoolId: string,
  billingAccountId: string,
  paymentMethodId: string,
) {
  const path = `/schools/${schoolId}/families/${billingAccountId}`;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId)
    return {
      ok: false,
      message: "Sign in again before changing the default card.",
    };
  const [{ data: method }, canManage] = await Promise.all([
    supabase
      .from("billing_payment_methods")
      .select("id,status,is_default")
      .eq("id", paymentMethodId)
      .eq("school_id", schoolId)
      .eq("billing_account_id", billingAccountId)
      .maybeSingle(),
    checkSchoolCapability(supabase, schoolId, "school.billing.manage"),
  ]);
  if (!canManage || !method || method.status !== "active")
    return {
      ok: false,
      message: "This payment method cannot be made the default.",
    };
  if (method.is_default)
    return { ok: true, message: "This card is already the default." };

  const admin = createAdminClient();
  const { error } = await admin.rpc("set_default_billing_payment_method", {
    p_payment_method_id: paymentMethodId,
  });
  if (error)
    return {
      ok: false,
      message: "The default card could not be changed. Nothing changed.",
    };
  const { error: auditError } = await admin.from("audit_log").insert({
    school_id: schoolId,
    actor_profile_id: profileId,
    action: "payment_method.default_changed",
    entity_type: "billing_payment_method",
    entity_id: paymentMethodId,
    metadata: { billing_account_id: billingAccountId },
  });
  if (auditError)
    return {
      ok: false,
      message: "The default changed, but its audit entry needs reconciliation.",
    };
  revalidatePath(path);
  return {
    ok: true,
    message:
      "Default card updated. Existing automatic-payment permission remains tied to its originally authorized card.",
  };
}

export async function removeFamilyPaymentMethod(
  schoolId: string,
  billingAccountId: string,
  paymentMethodId: string,
) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId)
    return { ok: false, message: "Sign in again before removing this card." };

  const [{ data: method }, canManage] = await Promise.all([
    supabase
      .from("billing_payment_methods")
      .select("id, status")
      .eq("id", paymentMethodId)
      .eq("school_id", schoolId)
      .eq("billing_account_id", billingAccountId)
      .maybeSingle(),
    checkSchoolCapability(supabase, schoolId, "school.billing.manage"),
  ]);
  if (!canManage || !method || method.status === "detached") {
    return { ok: false, message: "This payment method cannot be removed." };
  }

  const admin = createAdminClient();
  const { error: auditStartError } = await admin.from("audit_log").insert({
    school_id: schoolId,
    actor_profile_id: profileId,
    action: "payment_method.revocation_started",
    entity_type: "billing_payment_method",
    entity_id: paymentMethodId,
    metadata: { billing_account_id: billingAccountId },
  });
  if (auditStartError)
    return {
      ok: false,
      message: "Removal could not be recorded. Nothing changed.",
    };

  const { data: revocation, error: beginError } = await admin
    .rpc("begin_payment_method_revocation", {
      p_payment_method_id: paymentMethodId,
    })
    .maybeSingle();
  if (beginError || !revocation?.provider_account_id) {
    return {
      ok: false,
      message: "Removal could not start. The card will not be charged.",
    };
  }

  try {
    await getStripe().paymentMethods.detach(
      revocation.provider_payment_method_id,
      {},
      { stripeAccount: revocation.provider_account_id },
    );
  } catch (error) {
    const missing =
      error instanceof Error && error.message.includes("No such PaymentMethod");
    if (!missing)
      return {
        ok: false,
        message:
          "Consent was revoked. Stripe removal is pending and can be retried.",
      };
  }

  const { error: finishError } = await admin.rpc(
    "complete_payment_method_revocation",
    { p_payment_method_id: paymentMethodId },
  );
  if (finishError)
    return {
      ok: false,
      message:
        "Consent was revoked. Stripe removal completed; local reconciliation is pending.",
    };

  const { error: auditCompleteError } = await admin.from("audit_log").insert({
    school_id: schoolId,
    actor_profile_id: profileId,
    action: "payment_method.revocation_completed",
    entity_type: "billing_payment_method",
    entity_id: paymentMethodId,
    metadata: { billing_account_id: billingAccountId },
  });
  if (auditCompleteError)
    return {
      ok: false,
      message:
        "The card was removed, but its audit entry needs reconciliation.",
    };
  return {
    ok: true,
    message: "Future charge consent revoked and card removed from Stripe.",
  };
}
