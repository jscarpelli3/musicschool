"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  protectServerAction,
  RequestBoundaryError,
} from "@/lib/security/request-boundary";
import { createAdminClient } from "@/lib/supabase/admin";

export async function authorizeAutomaticPayment(
  token: string,
  capValue: string,
  noCap: boolean,
  noticeDays: number,
) {
  if (!/^[A-Za-z0-9_-]{20,256}$/.test(token))
    return { ok: false, message: "This authorization link is invalid." };
  try {
    await protectServerAction({
      scope: "billing.automatic.authorize",
      subject: `token:${token}`,
      limit: 8,
      windowSeconds: 900,
      blockSeconds: 900,
    });
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof RequestBoundaryError && error.code === "rate_limited"
          ? "Too many attempts were made. Wait 15 minutes and try again."
          : "This request could not be validated. Reload and try again.",
    };
  }
  const capText = capValue.trim();
  if (!noCap && !/^\d{1,7}(\.\d{1,2})?$/.test(capText))
    return { ok: false, message: "Enter a valid monthly maximum." };
  if (!Number.isInteger(noticeDays) || noticeDays < 1 || noticeDays > 14)
    return { ok: false, message: "Choose a valid notice period." };
  const requestHeaders = await headers();
  const fingerprint = (value: string) =>
    createHash("sha256").update(value).digest("hex");
  const { error } = await createAdminClient().rpc(
    "accept_automatic_payment_authorization",
    {
      raw_token: token,
      p_monthly_cap_cents: noCap ? null : Math.round(Number(capText) * 100),
      p_advance_notice_days: noticeDays,
      p_evidence: {
        ip_sha256: fingerprint(
          requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ||
            "unavailable",
        ),
        user_agent_sha256: fingerprint(
          requestHeaders.get("user-agent") || "unavailable",
        ),
        disclosure_render: "automatic-itemized-v2",
      },
    },
  );
  if (error)
    return {
      ok: false,
      message: error.message.includes("active_saved_method_required")
        ? "Your saved card is still being confirmed. Wait a moment, then refresh this page."
        : "Automatic payment could not be authorized. Ask the teacher for a new link.",
    };
  revalidatePath(`/automatic-payment/${token}`);
  return { ok: true, message: "Automatic payment authorized." };
}
