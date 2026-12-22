import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import type { Database } from "@/types/database";
import { billingPeriodDescriptor, billingPeriodStates } from "@/lib/domain/state-descriptors";
import { personDisplayName } from "@/lib/people/display-name";

type Client = SupabaseClient<Database>;

export type SchoolInvoice = {
  id: string;
  billingAccountId: string;
  familyName: string;
  studentNames: string[];
  label: string;
  amountDueCents: number;
  currency: string;
  status: string;
  statusLabel: string;
  periodStart: string;
  periodEnd: string;
  createdAt: string;
  updatedAt: string;
  approvalSentAt: string | null;
  approvedAt: string | null;
  lineCount: number;
  payerReviewReason: string | null;
  payerReviewNote: string | null;
  hasFailedPayment: boolean;
};

export async function loadSchoolInvoices(client: Client, schoolId: string, limit?: number): Promise<SchoolInvoice[]> {
  let periodQuery = client.from("billing_periods")
    .select("id,billing_account_id,label,amount_due_cents,currency,status,period_start,period_end,created_at,updated_at")
    .eq("school_id", schoolId)
    .order("updated_at", { ascending: false });
  if (limit) periodQuery = periodQuery.limit(limit);
  const [{ data: periods, error: periodError }, { data: accounts, error: accountError }, { data: studentLinks, error: studentLinkError }, { data: people, error: peopleError }] = await Promise.all([
    periodQuery,
    client.from("billing_accounts").select("id,name").eq("school_id", schoolId),
    client.from("billing_account_students").select("billing_account_id,student_id").eq("school_id", schoolId),
    client.from("people").select("id,first_name,last_name,preferred_name").eq("school_id", schoolId).eq("status", "active"),
  ]);
  if (periodError || accountError || studentLinkError || peopleError) throw new Error("Invoices could not be loaded.");
  const accountNames = new Map((accounts ?? []).map((account) => [account.id, account.name]));
  const personNames = new Map((people ?? []).map((person) => [person.id, personDisplayName(person)]));
  const studentsByAccount = (studentLinks ?? []).reduce<Record<string, string[]>>((grouped, link) => {
    const studentName = personNames.get(link.student_id);
    if (studentName) (grouped[link.billing_account_id] ??= []).push(studentName);
    return grouped;
  }, {});
  const periodIds = (periods ?? []).map((period) => period.id);
  const [{ data: lines, error: lineError }, { data: approvals, error: approvalError }, { data: failedEvents, error: failedEventError }] = periodIds.length
    ? await Promise.all([
      client.from("billing_line_items").select("billing_period_id").eq("school_id", schoolId).in("billing_period_id", periodIds),
      client.from("billing_approval_requests").select("id,billing_period_id,approval_status,rejection_reason_code,rejection_note,created_at,approved_at").eq("school_id", schoolId).in("billing_period_id", periodIds).order("created_at", { ascending: false }),
      client.from("billing_approval_events").select("approval_request_id").eq("school_id", schoolId).eq("event_type", "payment_failed"),
    ])
    : [{ data: [], error: null }, { data: [], error: null }, { data: [], error: null }];
  if (lineError || approvalError || failedEventError) throw new Error("Invoice details could not be loaded.");
  const lineCounts = (lines ?? []).reduce<Record<string, number>>((counts, line) => { counts[line.billing_period_id] = (counts[line.billing_period_id] ?? 0) + 1; return counts; }, {});
  const latestApproval = new Map<string, (typeof approvals)[number]>();
  for (const approval of approvals ?? []) if (approval.billing_period_id && !latestApproval.has(approval.billing_period_id)) latestApproval.set(approval.billing_period_id, approval);
  const periodByApprovalId = new Map((approvals ?? []).flatMap((approval) => approval.billing_period_id ? [[approval.id, approval.billing_period_id] as const] : []));
  const periodsWithFailedPayment = new Set((failedEvents ?? []).flatMap((event) => {
    const periodId = periodByApprovalId.get(event.approval_request_id);
    return periodId ? [periodId] : [];
  }));
  return (periods ?? []).map((period) => ({
    id: period.id,
    billingAccountId: period.billing_account_id,
    familyName: accountNames.get(period.billing_account_id) ?? "Family account",
    studentNames: (studentsByAccount[period.billing_account_id] ?? []).sort((a, b) => a.localeCompare(b)),
    label: period.label,
    amountDueCents: period.amount_due_cents,
    currency: period.currency,
    status: period.status,
    statusLabel: billingPeriodDescriptor(period.status).label,
    periodStart: period.period_start,
    periodEnd: period.period_end,
    createdAt: period.created_at,
    updatedAt: period.updated_at,
    approvalSentAt: latestApproval.get(period.id)?.created_at ?? null,
    approvedAt: latestApproval.get(period.id)?.approved_at ?? null,
    lineCount: lineCounts[period.id] ?? 0,
    payerReviewReason: latestApproval.get(period.id)?.approval_status === "rejected" ? latestApproval.get(period.id)?.rejection_reason_code ?? null : null,
    payerReviewNote: latestApproval.get(period.id)?.approval_status === "rejected" ? latestApproval.get(period.id)?.rejection_note ?? null : null,
    hasFailedPayment: periodsWithFailedPayment.has(period.id),
  }));
}

export function invoiceNeedsAttention(invoice: SchoolInvoice) {
  return !billingPeriodDescriptor(invoice.status).terminal;
}

const attentionStatuses = Object.entries(billingPeriodStates)
  .filter(([, descriptor]) => !descriptor.terminal)
  .map(([status]) => status);

export const loadSchoolInvoiceSummary = cache(async function loadSchoolInvoiceSummary(client: Client, schoolId: string, limit = 6) {
  const [invoices, countResult, outsidePaymentCountResult] = await Promise.all([
    loadSchoolInvoices(client, schoolId, limit),
    client.from("billing_periods").select("id", { count: "exact", head: true }).eq("school_id", schoolId).in("status", attentionStatuses),
    client.from("billing_periods").select("id", { count: "exact", head: true }).eq("school_id", schoolId).eq("collection_method", "outside_only").in("status", attentionStatuses),
  ]);
  if (countResult.error || outsidePaymentCountResult.error) throw new Error("Invoice attention count could not be loaded.");
  return { invoices, attentionCount: countResult.count ?? 0, outsidePaymentAttentionCount: outsidePaymentCountResult.count ?? 0 };
});
