"use server";

import { revalidatePath } from "next/cache";
import type { Json } from "@/types/database";
import { createClient } from "@/lib/supabase/server";
import { dispatchLessonRequestEmails } from "@/lib/notifications/dispatch-lesson-request-emails";
import {
  protectServerAction,
  RequestBoundaryError,
} from "@/lib/security/request-boundary";
import {
  isLessonRequestedResolution,
  isLessonRequestType,
  type LessonRequestedResolution,
  type LessonRequestType,
} from "@/lib/scheduling/lesson-domain-contracts";

type Preview = {
  lesson_id: string;
  request_type: LessonRequestType;
  lesson_starts_at: string;
  cutoff_hours: number;
  within_policy_window: boolean;
  policy_disposition: string;
  policy_guidance: string;
  accounting_state: string;
  late_lesson_resolution: string | null;
  late_reschedule_fee_cents: number;
  replacement_window_days: number | null;
  must_keep_assigned_teacher: boolean;
  approval_mode: string;
  refund_portal_mode: string;
  policy_available: boolean;
};
const UUID = /^[0-9a-f-]{36}$/i;
function object(value: Json): Record<string, Json | undefined> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value
    : null;
}
function parsePreview(value: Json): Preview | null {
  const item = object(value);
  if (
    !item ||
    typeof item.lesson_id !== "string" ||
    typeof item.lesson_starts_at !== "string" ||
    typeof item.cutoff_hours !== "number" ||
    typeof item.within_policy_window !== "boolean" ||
    typeof item.policy_guidance !== "string" ||
    typeof item.accounting_state !== "string" ||
    typeof item.policy_disposition !== "string"
  )
    return null;
  if (
    typeof item.request_type !== "string" ||
    !isLessonRequestType(item.request_type)
  )
    return null;
  return {
    lesson_id: item.lesson_id,
    request_type: item.request_type,
    lesson_starts_at: item.lesson_starts_at,
    cutoff_hours: item.cutoff_hours,
    within_policy_window: item.within_policy_window,
    policy_disposition: item.policy_disposition,
    policy_guidance: item.policy_guidance,
    accounting_state: item.accounting_state,
    late_lesson_resolution:
      typeof item.late_lesson_resolution === "string"
        ? item.late_lesson_resolution
        : null,
    late_reschedule_fee_cents:
      typeof item.late_reschedule_fee_cents === "number"
        ? item.late_reschedule_fee_cents
        : 0,
    replacement_window_days:
      typeof item.replacement_window_days === "number"
        ? item.replacement_window_days
        : null,
    must_keep_assigned_teacher: item.must_keep_assigned_teacher === true,
    approval_mode:
      typeof item.approval_mode === "string"
        ? item.approval_mode
        : "owner_review",
    refund_portal_mode:
      typeof item.refund_portal_mode === "string"
        ? item.refund_portal_mode
        : "contact_school",
    policy_available: item.policy_available !== false,
  };
}
export async function previewLessonRequest(
  lessonId: string,
  requestType: LessonRequestType,
) {
  if (!UUID.test(lessonId))
    return {
      ok: false as const,
      message: "That lesson could not be verified.",
    };
  if (!isLessonRequestType(requestType))
    return {
      ok: false as const,
      message: "That request type could not be verified.",
    };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId)
    return {
      ok: false as const,
      message: "Sign in again before requesting a lesson change.",
    };
  try {
    await protectServerAction({
      scope: "portal.lesson.preview",
      subject: `actor:${profileId}|lesson:${lessonId}`,
      limit: 30,
      windowSeconds: 600,
    });
  } catch (caught) {
    return {
      ok: false as const,
      message:
        caught instanceof RequestBoundaryError && caught.code === "rate_limited"
          ? "Too many requests were made. Wait a few minutes and try again."
          : "This request could not be validated. Reload and try again.",
    };
  }
  const { data, error } = await supabase.rpc(
    "preview_client_lesson_change_request",
    { p_lesson_event_id: lessonId, p_request_type: requestType },
  );
  const preview = data ? parsePreview(data) : null;
  return error || !preview
    ? {
        ok: false as const,
        message:
          "This request cannot be prepared. Contact the school for help.",
      }
    : { ok: true as const, preview };
}
export async function submitLessonRequest(
  lessonId: string,
  requestType: LessonRequestType,
  resolution: LessonRequestedResolution,
  note = "",
) {
  if (!UUID.test(lessonId))
    return {
      ok: false as const,
      message: "That lesson could not be verified.",
    };
  if (
    !isLessonRequestType(requestType) ||
    !isLessonRequestedResolution(resolution)
  )
    return {
      ok: false as const,
      message: "That request could not be verified.",
    };
  const cleanNote = note.trim();
  if (cleanNote.length > 1000)
    return { ok: false as const, message: "Keep the note under 1,000 characters." };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId)
    return {
      ok: false as const,
      message: "Sign in again before requesting a lesson change.",
    };
  try {
    await protectServerAction({
      scope: "portal.lesson.submit",
      subject: `actor:${profileId}|lesson:${lessonId}`,
      limit: 5,
      windowSeconds: 3600,
      blockSeconds: 900,
    });
  } catch (caught) {
    return {
      ok: false as const,
      message:
        caught instanceof RequestBoundaryError && caught.code === "rate_limited"
          ? "Too many change requests were submitted. Wait before trying again."
          : "This request could not be validated. Reload and try again.",
    };
  }
  const { data, error } = await supabase.rpc(
    "submit_client_lesson_change_request_with_note",
    {
      p_lesson_event_id: lessonId,
      p_request_type: requestType,
      p_requested_resolution: resolution,
      p_request_note: cleanNote,
    },
  );
  const result = data ? object(data) : null;
  if (
    error?.code === "23505" ||
    error?.message.includes("lesson_change_requests_one_active_per_lesson")
  )
    return {
      ok: false as const,
      message:
        "A change request for this lesson is already waiting for the school. Reload to see it.",
    };
  if (error || !result || typeof result.request_id !== "string")
    return {
      ok: false as const,
      message: "Your request was not recorded. Please try again.",
    };
  const delivery = await dispatchLessonRequestEmails(result.request_id);
  revalidatePath("/portal");
  return {
    ok: true as const,
    result: result.result,
    requestId: result.request_id,
    requestedAt:
      typeof result.requested_at === "string"
        ? result.requested_at
        : new Date().toISOString(),
    deliveryFailed: delivery.failed > 0,
  };
}

export async function loadPortalRescheduleSlots(lessonId: string) {
  if (!UUID.test(lessonId))
    return {
      ok: false as const,
      message: "That lesson could not be verified.",
      slots: [],
    };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId)
    return {
      ok: false as const,
      message: "Sign in again to see available times.",
      slots: [],
    };
  try {
    await protectServerAction({
      scope: "portal.lesson.slots",
      subject: `actor:${profileId}|lesson:${lessonId}`,
      limit: 20,
      windowSeconds: 600,
    });
  } catch (caught) {
    return {
      ok: false as const,
      message:
        caught instanceof RequestBoundaryError && caught.code === "rate_limited"
          ? "Too many availability checks were made. Wait a few minutes and try again."
          : "Available times could not be checked.",
      slots: [],
    };
  }
  const { data, error } = await supabase.rpc(
    "get_client_portal_reschedule_slots",
    { p_lesson_event_id: lessonId },
  );
  return error
    ? {
        ok: false as const,
        message:
          "Available times could not be loaded. You can still request another time.",
        slots: [],
      }
    : { ok: true as const, message: "", slots: data ?? [] };
}

export async function reschedulePortalLessonToOpenSlot(
  lessonId: string,
  teacherId: string,
  startsAt: string,
) {
  if (
    !UUID.test(lessonId) ||
    !UUID.test(teacherId) ||
    !Number.isFinite(Date.parse(startsAt))
  )
    return {
      ok: false as const,
      message: "That available time could not be verified.",
    };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId)
    return {
      ok: false as const,
      message: "Sign in again before rescheduling.",
    };
  try {
    await protectServerAction({
      scope: "portal.lesson.slot-reschedule",
      subject: `actor:${profileId}|lesson:${lessonId}`,
      limit: 5,
      windowSeconds: 3600,
      blockSeconds: 900,
    });
  } catch (caught) {
    return {
      ok: false as const,
      message:
        caught instanceof RequestBoundaryError && caught.code === "rate_limited"
          ? "Too many reschedule attempts were made. Wait before trying again."
          : "This reschedule could not be validated.",
    };
  }
  const { error } = await supabase.rpc(
    "reschedule_client_portal_lesson_to_open_slot",
    {
      p_lesson_event_id: lessonId,
      p_teacher_id: teacherId,
      p_starts_at: startsAt,
    },
  );
  if (error) {
    console.error("Portal lesson reschedule failed", {
      code: error.code,
      message: error.message,
      details: error.details,
      lessonId,
      teacherId,
      startsAt,
    });
    return {
      ok: false as const,
      message: error.message.includes("slot_no_longer_available")
        ? "That time is no longer available. Nothing changed. Choose another opening, or send a request to the school below."
        : error.message.includes("lesson_reschedule_blocked:")
          ? `The school requires help with this change: ${error.message.split("lesson_reschedule_blocked:")[1]?.trim() || "Contact the school to change this lesson."} Nothing changed. You can send a request below.`
          : error.message.includes("lesson_status_changed")
            ? "This lesson’s status changed after the openings were loaded, so it was not moved. Refresh the portal, or send a request to the school below."
          : error.message.includes("portal_access_denied") || error.code === "42501"
            ? "We couldn’t verify your access to this lesson. Nothing changed. Refresh the portal and sign in again, or contact the school below."
            : "We couldn’t move the lesson online. Nothing changed. Send a request to the school below and they will get back to you.",
    };
  }
  revalidatePath("/portal");
  return { ok: true as const, message: "Lesson rescheduled." };
}
