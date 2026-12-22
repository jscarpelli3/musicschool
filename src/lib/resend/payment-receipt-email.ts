import { EMAIL_COLORS, EMAIL_FONT } from "@/lib/resend/email-brand";
import type { BillingApprovalEmailGroup, BillingApprovalEmailLine } from "@/lib/resend/billing-approval-email";
import { secureEmailContent } from "@/lib/resend/email-security";

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character] ?? character);
}

function dateLabel(value: string | null) {
  if (!value) return null;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));
}

function textLine(line: BillingApprovalEmailLine) {
  const when = dateLabel(line.serviceDate);
  return `  ${when ? `${when} · ` : ""}${line.description} — ${line.amount}`;
}

function htmlLine(line: BillingApprovalEmailLine) {
  const when = dateLabel(line.serviceDate);
  return `<tr><td style="padding:9px 14px 9px 0;border-top:1px solid ${EMAIL_COLORS.line};font-size:14px;line-height:1.45">${when ? `<span style="display:block;color:${EMAIL_COLORS.muted};font-size:12px">${escapeHtml(when)}</span>` : ""}${escapeHtml(line.description)}</td><td style="padding:9px 0;border-top:1px solid ${EMAIL_COLORS.line};font-size:14px;text-align:right;white-space:nowrap">${escapeHtml(line.amount)}</td></tr>`;
}

export function paymentReceiptEmail(input: {
  schoolName: string;
  payerName: string;
  periodLabel: string;
  amountReceived: string;
  paymentDate: string;
  paymentMethod: string;
  remainingBalance: string;
  paidInFull: boolean;
  portalUrl: string;
  paymentSetupUrl?: string | null;
  studentGroups: BillingApprovalEmailGroup[];
  otherLines: BillingApprovalEmailLine[];
}) {
  const subject = `${input.schoolName}: payment receipt`;
  const detailLines = input.studentGroups.flatMap((group) => ["", `${group.studentName} · ${group.lessonCount} ${group.lessonCount === 1 ? "lesson" : "lessons"}`, ...group.lines.map(textLine)]);
  if (input.otherLines.length) detailLines.push("", "Other charges and credits", ...input.otherLines.map(textLine));
  const text = [
    `Hi ${input.payerName},`, "",
    `${input.schoolName} recorded your ${input.amountReceived} payment received on ${input.paymentDate} by ${input.paymentMethod}.`, "",
    input.paidInFull ? `Your ${input.periodLabel} statement is paid.` : `The remaining balance on your ${input.periodLabel} statement is ${input.remainingBalance}.`,
    ...detailLines, "",
    ...(input.paymentSetupUrl ? [
      "Want an easier way to pay next time?",
      "Save a card securely with Stripe. No payment is taken now, and you can choose whether to authorize automatic payments:",
      input.paymentSetupUrl,
      "",
    ] : []),
    `View your family record: ${input.portalUrl}`, "",
    "No action is needed. This receipt confirms a payment the school already received.",
  ].join("\n");
  const groups = input.studentGroups.map((group) => `<div style="margin-top:24px"><h2 style="margin:0 0 8px;font-size:16px;font-weight:600">${escapeHtml(group.studentName)} <span style="color:${EMAIL_COLORS.muted};font-weight:400">· ${group.lessonCount} ${group.lessonCount === 1 ? "lesson" : "lessons"}</span></h2><table role="presentation" style="width:100%;border-collapse:collapse">${group.lines.map(htmlLine).join("")}</table></div>`).join("");
  const other = input.otherLines.length ? `<div style="margin-top:24px"><h2 style="margin:0 0 8px;font-size:16px;font-weight:600">Other charges and credits</h2><table role="presentation" style="width:100%;border-collapse:collapse">${input.otherLines.map(htmlLine).join("")}</table></div>` : "";
  const setupHtml = input.paymentSetupUrl ? `<div style="margin:32px 0 0;padding:22px;background:${EMAIL_COLORS.surface};border:1px solid ${EMAIL_COLORS.line}"><h2 style="margin:0 0 8px;font-size:18px">Want an easier way to pay next time?</h2><p style="margin:0 0 18px;color:${EMAIL_COLORS.muted};font-size:14px;line-height:1.6">Save a card securely with Stripe. No payment is taken now, and you can choose whether to authorize automatic payments.</p><a href="${escapeHtml(input.paymentSetupUrl)}" style="display:inline-block;background:${EMAIL_COLORS.brand};color:${EMAIL_COLORS.canvas};padding:13px 20px;text-decoration:none">Set up future payments&nbsp; →</a></div>` : "";
  const html = `<!doctype html><html><body style="margin:0;background:${EMAIL_COLORS.canvas};color:${EMAIL_COLORS.ink};font-family:${EMAIL_FONT}"><div style="max-width:600px;margin:0 auto;padding:48px 24px"><p style="margin:0 0 32px;color:${EMAIL_COLORS.muted};font-size:12px;letter-spacing:.14em;text-transform:uppercase">${escapeHtml(input.schoolName)}</p><h1 style="margin:0 0 20px;font-size:34px;font-weight:600;line-height:1.15">Payment received</h1><p style="margin:0 0 16px;line-height:1.65">Hi ${escapeHtml(input.payerName)},</p><p style="margin:0;line-height:1.65">We recorded your <strong>${escapeHtml(input.amountReceived)}</strong> payment received on ${escapeHtml(input.paymentDate)} by ${escapeHtml(input.paymentMethod)}.</p><div style="margin:24px 0;padding:18px;background:${EMAIL_COLORS.surface};border:1px solid ${EMAIL_COLORS.line}"><p style="margin:0;font-size:16px;font-weight:600">${input.paidInFull ? `${escapeHtml(input.periodLabel)} is paid` : `Remaining balance: ${escapeHtml(input.remainingBalance)}`}</p></div>${groups}${other}<p style="margin:28px 0 18px;line-height:1.6">No action is needed. This receipt confirms a payment the school already received.</p><a href="${escapeHtml(input.portalUrl)}" style="display:inline-block;border:1px solid ${EMAIL_COLORS.brand};color:${EMAIL_COLORS.ink};padding:14px 22px;text-decoration:none">View family record&nbsp; →</a>${setupHtml}</div></body></html>`;
  return { subject, ...secureEmailContent({ text, html, includePortalFallback: false }) };
}
