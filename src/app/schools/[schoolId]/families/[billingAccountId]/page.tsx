import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  DetailHeader,
  DetailSection,
  EmptyDetail,
} from "@/components/people/detail-shell";
import { ApprovalList } from "@/components/approvals/approval-list";
import { LessonsToSchedule } from "@/components/scheduling/lessons-to-schedule";
import { loadOwnerApprovals } from "@/lib/approvals/owner-approvals";
import { loadMySchoolCapabilities } from "@/lib/auth/school-capabilities";
import { billingPeriodDescriptor } from "@/lib/domain/state-descriptors";
import { payerReviewReasonLabel } from "@/lib/billing/approval-review";
import { normalizeE164 } from "@/lib/phone";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { loadServiceEntitlements } from "@/lib/scheduling/service-entitlements";
import { CardSetupControls } from "./card-setup-controls";
import { AutomaticPaymentRequest } from "./automatic-payment-request";
import { BillingDraftForm } from "./billing-draft-form";
import { BillingApprovalEmail } from "./billing-approval-email";
import { InvoicePaymentCollection } from "@/components/billing/invoice-payment-collection";
import { InvoiceCollectionMethodControl } from "@/components/billing/invoice-collection-method-control";
import { BillingContactEmail } from "./billing-contact-email";
import { BillingContactPhone } from "./billing-contact-phone";
import { BillingPeriodLock } from "./billing-period-lock";
import { BillingPeriodUnlock } from "./billing-period-unlock";
import { ScrollToInvoice } from "./scroll-to-invoice";
import { BillingPeriodRevise } from "./billing-period-revise";
import { PaymentMethodRemove } from "./payment-method-remove";
import { PaymentMethodDefault } from "./payment-method-default";
import {
  BillingAdjustmentForm,
  BillingAdjustmentRemove,
} from "./billing-adjustments";
import { BillingLineDefer } from "./billing-line-defer";
import { BillingArchive } from "./billing-archive";
import { RecordLessonCalendar } from "@/components/calendar/record-lesson-calendar";
import { schoolCalendarWindow } from "@/lib/calendar/school-calendar-window";
import { MdExpandMore } from "react-icons/md";
import { calendarMonthCutoff, formatCompactDate } from "@/lib/date-format";
import { getStripeMode } from "@/lib/stripe/server";
import { ServiceLocationForm } from "./service-location-form";
import { lessonPlaceLabel } from "@/lib/scheduling/lesson-place-label";
import { personDisplayName } from "@/lib/people/display-name";
import { FamilyRecordEditor } from "./family-record-editor";

export const dynamic = "force-dynamic";

const name = personDisplayName;

export default async function FamilyDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolId: string; billingAccountId: string }>;
  searchParams: Promise<{
    card?: string;
    billing?: string;
    period?: string;
    prepareInvoice?: string;
  }>;
}) {
  const { schoolId, billingAccountId } = await params;
  const {
    card,
    billing,
    period: selectedPeriodId,
    prepareInvoice,
  } = await searchParams;
  const stripeLivemode = getStripeMode() === "live";
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId)
    redirect(`/login?next=/schools/${schoolId}/families/${billingAccountId}`);

  const initial = await Promise.all([
    supabase
      .from("schools")
      .select("id, name, currency, timezone")
      .eq("id", schoolId)
      .maybeSingle(),
    supabase
      .from("school_members")
      .select("role")
      .eq("school_id", schoolId)
      .eq("profile_id", profileId)
      .eq("status", "active")
      .maybeSingle(),
    supabase
      .from("billing_accounts")
      .select("id, name, status, billing_contact_person_id")
      .eq("school_id", schoolId)
      .eq("id", billingAccountId)
      .maybeSingle(),
  ]);
  const failedInitial = initial.find((result) => result.error);
  if (failedInitial?.error)
    throw new Error(
      `Family detail could not load: ${failedInitial.error.message}`,
    );
  const [{ data: school }, { data: membership }, { data: account }] = initial;
  if (!school || !membership || !account) notFound();
  const capabilities = await loadMySchoolCapabilities(schoolId);
  const canManagePayments = capabilities.has("school.billing.manage");
  const canManageLessons = capabilities.has("school.lessons.manage");
  const archiveCutoff = calendarMonthCutoff(school.timezone, 6);
  const {
    rangeStart: calendarStart,
    rangeEnd: calendarEnd,
    queryStart,
    queryEnd,
  } = schoolCalendarWindow(school.timezone);

  const related = await Promise.all([
    supabase
      .from("people")
      .select("id, first_name, last_name, preferred_name, email, phone, status")
      .eq("school_id", schoolId),
    supabase
      .from("billing_account_students")
      .select("student_id")
      .eq("school_id", schoolId)
      .eq("billing_account_id", billingAccountId),
    supabase
      .from("billing_periods")
      .select(
        "id, label, period_start, period_end, status, amount_due_cents, currency, paid_at, collection_method",
      )
      .eq("school_id", schoolId)
      .eq("billing_account_id", billingAccountId)
      .or(`status.neq.paid,period_end.gte.${archiveCutoff}`)
      .order("period_start", { ascending: false })
      .limit(24),
    supabase
      .from("billing_periods")
      .select(
        "id, label, period_start, period_end, status, amount_due_cents, currency, paid_at, collection_method",
        { count: "exact" },
      )
      .eq("school_id", schoolId)
      .eq("billing_account_id", billingAccountId)
      .eq("status", "paid")
      .lt("period_end", archiveCutoff)
      .order("period_start", { ascending: false })
      .limit(50),
    supabase
      .from("billing_payment_methods")
      .select(
        "id, display_label, brand, last_four, exp_month, exp_year, is_default, status",
      )
      .eq("school_id", schoolId)
      .eq("billing_account_id", billingAccountId)
      .order("is_default", { ascending: false }),
    supabase
      .from("payment_attempts")
      .select(
        "id, billing_period_id, amount_cents, status, failure_message, payment_method_id, created_at",
      )
      .eq("school_id", schoolId)
      .eq("billing_account_id", billingAccountId)
      .order("created_at", { ascending: false }),
    supabase
      .from("payment_method_setup_requests")
      .select("id, status, expires_at, created_at")
      .eq("school_id", schoolId)
      .eq("billing_account_id", billingAccountId)
      .order("created_at", { ascending: false })
      .limit(3),
    supabase
      .from("school_payment_connections")
      .select("status, charges_enabled")
      .eq("school_id", schoolId)
      .eq("provider", "stripe")
      .eq("livemode", stripeLivemode)
      .maybeSingle(),
    supabase
      .from("billing_approval_requests")
      .select(
        "id, billing_period_id, approval_status, approved_at, rejected_at, rejection_reason_code, rejection_note, created_at",
      )
      .eq("school_id", schoolId)
      .eq("billing_account_id", billingAccountId)
      .order("created_at", { ascending: false }),
    supabase
      .from("email_deliveries")
      .select("approval_request_id, recipient_email, status, created_at")
      .eq("school_id", schoolId)
      .eq("billing_account_id", billingAccountId)
      .order("created_at", { ascending: false }),
    supabase
      .from("service_products")
      .select("id,name,duration_minutes,price_cents,currency")
      .eq("school_id", schoolId)
      .eq("status", "active")
      .order("name"),
    supabase
      .from("lesson_places")
      .select("id,name,kind,status")
      .eq("school_id", schoolId),
    supabase
      .from("teachers")
      .select("person_id,outside_availability_policy")
      .eq("school_id", schoolId),
    supabase
      .from("teacher_availability_rules")
      .select(
        "id,teacher_id,weekday,start_time,end_time,effective_from,effective_until",
      )
      .eq("school_id", schoolId)
      .order("weekday")
      .order("start_time"),
    supabase
      .from("lesson_events")
      .select("teacher_id,student_id,starts_at,ends_at,status")
      .eq("school_id", schoolId)
      .gte("starts_at", queryStart)
      .lt("starts_at", queryEnd),
    canManagePayments
      ? supabase.rpc("get_outstanding_lessons_for_billing_account", {
          p_school_id: schoolId,
          p_billing_account_id: billingAccountId,
        })
      : Promise.resolve({ data: [], error: null }),
    canManagePayments
      ? supabase
          .from("family_service_locations")
          .select(
            "id,mode,label,address_line_1,address_line_2,city,region,postal_code,access_notes",
          )
          .eq("school_id", schoolId)
          .eq("billing_account_id", billingAccountId)
          .eq("status", "active")
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase
      .from("school_instruments")
      .select("id,name,is_active")
      .eq("school_id", schoolId)
      .order("name"),
    supabase
      .from("teacher_instruments")
      .select("teacher_id,instrument_id")
      .eq("school_id", schoolId),
    supabase
      .from("billing_collection_mandates")
      .select("id")
      .eq("school_id", schoolId)
      .eq("billing_account_id", billingAccountId)
      .eq("status", "active")
      .maybeSingle(),
    canManagePayments
      ? createAdminClient()
          .from("invoice_checkout_requests")
          .select("payment_attempt_id")
          .eq("school_id", schoolId)
          .eq("billing_account_id", billingAccountId)
          .eq("status", "open")
      : Promise.resolve({ data: [], error: null }),
    supabase
      .from("billing_approval_events")
      .select("approval_request_id")
      .eq("school_id", schoolId)
      .eq("event_type", "payment_failed"),
    supabase
      .from("invoice_settlement_entries")
      .select(
        "id,billing_period_id,entry_type,method,amount_cents,occurred_at,reference,note,source_entry_id",
      )
      .eq("school_id", schoolId)
      .eq("billing_account_id", billingAccountId)
      .order("created_at"),
    supabase
      .from("payment_refunds")
      .select("id,payment_attempt_id,amount_cents,status,reason,created_at")
      .eq("school_id", schoolId),
  ]);
  const failedRelated = related.find((result) => result.error);
  if (failedRelated?.error)
    throw new Error(
      `Family detail could not load: ${failedRelated.error.message}`,
    );
  const [
    peopleResult,
    studentsResult,
    periodsResult,
    archivedPeriodsResult,
    methodsResult,
    attemptsResult,
    setupRequestsResult,
    connectionResult,
    approvalRequestsResult,
    emailDeliveriesResult,
    productsResult,
    placesResult,
    teachersResult,
    availabilityResult,
    busyLessonsResult,
    outstandingLessonsResult,
    serviceLocationResult,
    instrumentsResult,
    teacherInstrumentsResult,
    mandateResult,
    activeCheckoutsResult,
    failedPaymentEventsResult,
    settlementsResult,
    refundsResult,
  ] = related;
  if (
    serviceLocationResult.data?.id &&
    serviceLocationResult.data.mode === "stored"
  ) {
    const { error: accessLogError } = await createAdminClient()
      .from("service_location_access_log")
      .insert({
        school_id: schoolId,
        service_location_id: serviceLocationResult.data.id,
        lesson_event_id: null,
        actor_profile_id: profileId,
        purpose: "management_review",
      });
    if (accessLogError)
      throw new Error("Protected family address access could not be recorded.");
  }
  const outstandingLessonChoices = (outstandingLessonsResult.data ?? []).map(
    (lesson) => ({
      lessonEventId: lesson.lesson_event_id,
      studentName: lesson.student_name,
      offeringName: lesson.offering_name,
      serviceDate: lesson.service_date,
      startsAt: lesson.starts_at,
      amountCents: lesson.amount_cents,
      currency: lesson.currency,
    }),
  );
  const periodIds = [
    ...(periodsResult.data ?? []),
    ...(archivedPeriodsResult.data ?? []),
  ].map((period) => period.id);
  const { data: lineItems, error: lineItemsError } = periodIds.length
    ? await supabase
        .from("billing_line_items")
        .select(
          "id, billing_period_id, description, service_date, amount_cents, metadata, source_type",
        )
        .eq("school_id", schoolId)
        .in("billing_period_id", periodIds)
        .order("service_date", { ascending: true, nullsFirst: false })
        .order("created_at")
    : { data: [], error: null };
  if (lineItemsError)
    throw new Error(`Billing detail could not load: ${lineItemsError.message}`);
  const people = new Map(
    (peopleResult.data ?? []).map((person) => [person.id, person]),
  );
  const contact = people.get(account.billing_contact_person_id);
  const contactPhone = normalizeE164(contact?.phone ?? "");
  const { data: smsConsentState } = contactPhone
    ? await createAdminClient().rpc("get_sms_consent_state", {
        p_phone_e164: contactPhone,
        p_school_name: school.name,
      })
    : { data: "not_enrolled" };
  const students = (studentsResult.data ?? []).flatMap((link) => {
    const person = people.get(link.student_id);
    return person ? [{ id: link.student_id, person }] : [];
  });
  const { data: studentDefaults, error: studentDefaultsError } = students.length
    ? await supabase
        .from("students")
        .select("person_id,primary_teacher_id")
        .eq("school_id", schoolId)
        .in(
          "person_id",
          students.map((student) => student.id),
        )
    : { data: [], error: null };
  if (studentDefaultsError)
    throw new Error(
      `Student scheduling defaults could not load: ${studentDefaultsError.message}`,
    );
  const { data: familyLessons, error: familyLessonsError } = students.length
    ? await supabase
        .from("lesson_events")
        .select(
          "id,student_id,teacher_id,product_id,instrument_id,place_id,starts_at,ends_at,status,outcome,actual_starts_at,actual_ends_at,actual_place_id",
        )
        .eq("school_id", schoolId)
        .in(
          "student_id",
          students.map((student) => student.id),
        )
        .gte("starts_at", queryStart)
        .lt("starts_at", queryEnd)
        .order("starts_at")
    : { data: [], error: null };
  if (familyLessonsError)
    throw new Error(
      `Family lesson calendar could not load: ${familyLessonsError.message}`,
    );
  const products = new Map(
    (productsResult.data ?? []).map((product) => [product.id, product.name]),
  );
  const places = new Map(
    (placesResult.data ?? []).map((place) => [
      place.id,
      lessonPlaceLabel(place),
    ]),
  );
  const instrumentNames = new Map(
    (instrumentsResult.data ?? []).map((instrument) => [
      instrument.id,
      instrument.name,
    ]),
  );
  const money = (cents: number, currency: string) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
      cents / 100,
    );
  const lineServiceWhen = (line: {
    source_type: string;
    service_date: string | null;
    metadata: unknown;
  }) => {
    if (
      line.source_type !== "lesson" ||
      !line.metadata ||
      typeof line.metadata !== "object" ||
      Array.isArray(line.metadata)
    )
      return line.service_date ?? "Period adjustment";
    const startsAt =
      "operational_starts_at" in line.metadata &&
      typeof line.metadata.operational_starts_at === "string"
        ? line.metadata.operational_starts_at
        : null;
    if (!startsAt || Number.isNaN(new Date(startsAt).getTime()))
      return line.service_date ?? "Lesson";
    return new Intl.DateTimeFormat("en-US", {
      timeZone: school.timezone,
      weekday: "long",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(startsAt));
  };
  const paidByPeriod = (attemptsResult.data ?? [])
    .filter((attempt) => attempt.status === "succeeded")
    .reduce<Record<string, number>>((totals, attempt) => {
      totals[attempt.billing_period_id] =
        (totals[attempt.billing_period_id] ?? 0) + attempt.amount_cents;
      return totals;
    }, {});
  const latestAttemptByPeriod = new Map<
    string,
    typeof attemptsResult.data extends (infer T)[] | null ? T : never
  >();
  for (const attempt of attemptsResult.data ?? [])
    if (!latestAttemptByPeriod.has(attempt.billing_period_id))
      latestAttemptByPeriod.set(attempt.billing_period_id, attempt);
  const openCheckoutAttemptIds = new Set(
    (activeCheckoutsResult.data ?? []).map(
      (request) => request.payment_attempt_id,
    ),
  );
  const hasActivePaymentMethod = (methodsResult.data ?? []).some(
    (method) => method.status === "active",
  );
  const settlementsByPeriod = (settlementsResult.data ?? []).reduce<
    Record<string, typeof settlementsResult.data>
  >((groups, entry) => {
    (groups[entry.billing_period_id] ??= []).push(entry);
    return groups;
  }, {});
  const refundsByAttempt = (refundsResult.data ?? []).reduce<
    Record<string, typeof refundsResult.data>
  >((groups, entry) => {
    (groups[entry.payment_attempt_id] ??= []).push(entry);
    return groups;
  }, {});
  const activePaymentMethodCount = (methodsResult.data ?? []).filter(
    (method) => method.status === "active",
  ).length;
  const readinessResults = canManagePayments
    ? await Promise.all(
        periodIds.map((billingPeriodId) =>
          supabase
            .rpc("get_billing_collection_readiness", {
              p_school_id: schoolId,
              p_billing_period_id: billingPeriodId,
            })
            .maybeSingle(),
        ),
      )
    : [];
  const readinessByPeriod = new Map(
    periodIds.flatMap((billingPeriodId, index) => {
      const result = readinessResults[index];
      return result?.data ? [[billingPeriodId, result.data] as const] : [];
    }),
  );
  const approvals = canManagePayments
    ? await loadOwnerApprovals(supabase, schoolId, {
        studentIds: students.map((student) => student.id),
      })
    : [];
  const entitlements = canManagePayments
    ? await loadServiceEntitlements(supabase, schoolId, {
        studentIds: students.map((student) => student.id),
      })
    : [];
  const stripeReady =
    connectionResult.data?.status === "enabled" &&
    connectionResult.data.charges_enabled;
  const currentMonth = new Intl.DateTimeFormat("en-CA", {
    timeZone: school.timezone,
    year: "numeric",
    month: "2-digit",
  }).format(new Date());
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: school.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const minimumTimeToday = new Intl.DateTimeFormat("en-GB", {
    timeZone: school.timezone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
  const lessonCreationOptions = canManageLessons
    ? {
        students: students.map((student) => ({
          id: student.id,
          label: name(student.person),
        })),
        defaultStudentId: students.length === 1 ? students[0].id : "",
        primaryTeacherByStudent: Object.fromEntries(
          (studentDefaults ?? []).flatMap((student) =>
            student.primary_teacher_id
              ? [[student.person_id, student.primary_teacher_id]]
              : [],
          ),
        ),
        teachers: (teachersResult.data ?? []).flatMap((teacher) => {
          const teacherPerson = people.get(teacher.person_id);
          return teacherPerson
            ? [
                {
                  id: teacher.person_id,
                  label: name(teacherPerson),
                  outsideAvailabilityPolicy:
                    teacher.outside_availability_policy === "require_approval"
                      ? ("require_approval" as const)
                      : ("notify_only" as const),
                },
              ]
            : [];
        }),
        products: (productsResult.data ?? []).map((product) => ({
          id: product.id,
          label: product.name,
          durationMinutes: product.duration_minutes,
          priceLabel: new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: product.currency,
          }).format(product.price_cents / 100),
        })),
        instruments: (instrumentsResult.data ?? [])
          .filter((instrument) => instrument.is_active)
          .map((instrument) => ({ id: instrument.id, label: instrument.name })),
        instrumentIdsByTeacher: (teacherInstrumentsResult.data ?? []).reduce<
          Record<string, string[]>
        >((groups, item) => {
          (groups[item.teacher_id] ??= []).push(item.instrument_id);
          return groups;
        }, {}),
        places: (placesResult.data ?? [])
          .filter(
            (place) =>
              place.status === "active" &&
              ["school", "student_home", "online"].includes(place.kind),
          )
          .map((place) => ({
            id: place.id,
            label: lessonPlaceLabel(place),
            kind: place.kind as "school" | "student_home" | "online",
          })),
        availability: availabilityResult.data ?? [],
        busyLessons: (busyLessonsResult.data ?? []).map((lesson) => ({
          teacherId: lesson.teacher_id,
          studentId: lesson.student_id,
          startsAt: lesson.starts_at,
          endsAt: lesson.ends_at,
          status: lesson.status,
        })),
        today,
        minimumTimeToday,
      }
    : undefined;
  const billingMessages: Record<string, string> = {
    prepared:
      "Draft prepared from the current schedule and saved to the billing ledger.",
    needs_review:
      "Draft stopped without changing the ledger. At least one lesson needs an outcome or an effective cancellation policy.",
    period_incomplete:
      "This account bills after service. Prepare this month after every scheduled lesson has ended and its outcome is recorded.",
    not_refreshable:
      "That period has already moved beyond review and cannot be refreshed.",
    invalid_month: "Choose a valid service month.",
    error:
      "The draft could not be prepared. The prior ledger state was left intact.",
  };
  const billingLines = lineItems ?? [];
  type BillingLine = (typeof billingLines)[number];
  const linesByPeriod = billingLines.reduce<Record<string, BillingLine[]>>(
    (groups, line) => {
      (groups[line.billing_period_id] ??= []).push(line);
      return groups;
    },
    {},
  );
  const periodByApprovalRequest = new Map(
    (approvalRequestsResult.data ?? []).map((request) => [
      request.id,
      request.billing_period_id,
    ]),
  );
  const failedPaymentPeriods = new Set(
    (failedPaymentEventsResult.data ?? []).flatMap((event) => {
      const billingPeriodId = periodByApprovalRequest.get(
        event.approval_request_id,
      );
      return billingPeriodId ? [billingPeriodId] : [];
    }),
  );
  const latestApprovalByPeriod = new Map<
    string,
    typeof approvalRequestsResult.data extends (infer T)[] | null ? T : never
  >();
  for (const request of approvalRequestsResult.data ?? [])
    if (
      request.billing_period_id &&
      !latestApprovalByPeriod.has(request.billing_period_id)
    )
      latestApprovalByPeriod.set(request.billing_period_id, request);
  const openPeriods = (periodsResult.data ?? []).filter(
    (billingPeriod) => !["paid", "void"].includes(billingPeriod.status),
  );
  const openAmountCents = openPeriods.reduce(
    (total, billingPeriod) => total + billingPeriod.amount_due_cents,
    0,
  );
  const pendingApprovalCount = [...latestApprovalByPeriod.values()].filter(
    (request) => request.approval_status === "pending",
  ).length;
  const failedPaymentCount = openPeriods.filter(
    (billingPeriod) => billingPeriod.status === "payment_failed",
  ).length;
  const autoChargeActive = Boolean(mandateResult.data);
  const latestEmailStatusByPeriod = new Map<string, string>();
  const latestEmailRecipientByPeriod = new Map<string, string>();
  for (const delivery of emailDeliveriesResult.data ?? []) {
    const billingPeriodId = periodByApprovalRequest.get(
      delivery.approval_request_id,
    );
    if (billingPeriodId && !latestEmailStatusByPeriod.has(billingPeriodId)) {
      latestEmailStatusByPeriod.set(billingPeriodId, delivery.status);
      latestEmailRecipientByPeriod.set(
        billingPeriodId,
        delivery.recipient_email,
      );
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-5 py-10 sm:px-8 sm:py-section">
      <DetailHeader
        kind="families"
        eyebrow={`${school.name} · Family account`}
        title={account.name}
        meta={`${account.status} billing relationship · ${students.length} ${students.length === 1 ? "student" : "students"}`}
      >
        <span
          className={`rounded-full border px-3 py-1.5 text-xs font-medium ${openPeriods.length ? "border-brand/40 bg-brand/10 text-brand" : "border-line bg-surface text-muted"}`}
        >
          {openPeriods.length
            ? `${openPeriods.length} open · ${money(openAmountCents, school.currency)}`
            : "No open invoices"}
        </span>
        {pendingApprovalCount ? (
          <span className="rounded-full border border-danger/40 bg-danger/10 px-3 py-1.5 text-xs font-medium text-danger">
            {pendingApprovalCount}{" "}
            {pendingApprovalCount === 1 ? "approval" : "approvals"} waiting
          </span>
        ) : null}
        {failedPaymentCount ? (
          <span className="rounded-full border border-danger/50 bg-danger/15 px-3 py-1.5 text-xs font-semibold text-danger">
            Payment failed
          </span>
        ) : null}
        <span
          className={`rounded-full border px-3 py-1.5 text-xs font-medium ${hasActivePaymentMethod ? "border-brand/40 bg-brand/10 text-brand" : "border-danger/40 bg-danger/10 text-danger"}`}
        >
          {hasActivePaymentMethod
            ? "Payment method ready"
            : "No payment method set up"}
        </span>
        {autoChargeActive ? (
          <span className="rounded-full border border-brand/40 bg-brand/10 px-3 py-1.5 text-xs font-medium text-brand">
            Automatic payment authorized
          </span>
        ) : null}
      </DetailHeader>

      {approvals.length ? (
        <DetailSection
          title="Needs approval"
          description="Pending owner decisions involving students in this family."
        >
          <ApprovalList
            schoolId={schoolId}
            items={approvals}
            timezone={school.timezone}
            compact
          />
        </DetailSection>
      ) : null}
      {entitlements.length ? (
        <DetailSection
          title="Lessons to schedule"
          description="Replacement lesson time still owed to this family."
        >
          <LessonsToSchedule
            schoolId={schoolId}
            items={entitlements}
            timezone={school.timezone}
            lessonCreationOptions={lessonCreationOptions}
            compact
          />
        </DetailSection>
      ) : null}

      <RecordLessonCalendar
        title="Family lesson calendar"
        description="Lessons for every student on this account. Move between months without leaving the record."
        schoolId={schoolId}
        id={`family-${billingAccountId}-calendar`}
        lessons={(familyLessons ?? []).map((lesson) => {
          const studentPerson = people.get(lesson.student_id);
          const teacherPerson = people.get(lesson.teacher_id);
          return {
            id: lesson.id,
            studentId: lesson.student_id,
            studentName: studentPerson ? name(studentPerson) : "Student",
            teacherId: lesson.teacher_id,
            teacherName: teacherPerson
              ? name(teacherPerson)
              : "Unassigned teacher",
            productName: products.get(lesson.product_id) ?? "Lesson",
            instrumentName: lesson.instrument_id
              ? (instrumentNames.get(lesson.instrument_id) ??
                "Instrument not found")
              : "Not recorded",
            placeName:
              places.get(lesson.actual_place_id ?? lesson.place_id) ??
              "Unassigned place",
            startsAt: lesson.actual_starts_at ?? lesson.starts_at,
            endsAt: lesson.actual_ends_at ?? lesson.ends_at,
            status: lesson.outcome ?? lesson.status,
            billingAccounts: [{ id: billingAccountId, name: account.name }],
          };
        })}
        rangeStart={calendarStart}
        rangeEnd={calendarEnd}
        timeZone={school.timezone}
        lessonCreationOptions={lessonCreationOptions}
      />

      <DetailSection
        title="Primary payer"
        description="The person currently responsible for this billing account."
      >
        {contact ? (
          <div>
            <p className="font-display text-3xl">{name(contact)}</p>
            <p className="mt-3 text-xs uppercase tracking-[0.14em] text-brand">
              {contact.status}
            </p>
            {canManagePayments ? (
              <>
                <div className="mt-5">
                  <FamilyRecordEditor
                    schoolId={schoolId}
                    billingAccountId={billingAccountId}
                    accountName={account.name}
                    firstName={contact.first_name}
                    lastName={contact.last_name}
                  />
                </div>
                <BillingContactEmail
                  schoolId={schoolId}
                  billingAccountId={billingAccountId}
                  email={contact.email ?? ""}
                  hasPendingApproval={(approvalRequestsResult.data ?? []).some(
                    (request) => request.approval_status === "pending",
                  )}
                />
                <BillingContactPhone
                  schoolId={schoolId}
                  schoolName={school.name}
                  billingAccountId={billingAccountId}
                  phone={contact.phone ?? ""}
                  consentState={smsConsentState ?? "not_enrolled"}
                />
              </>
            ) : (
              <>
                <p className="mt-3 text-sm text-muted">
                  {contact.email || "No email recorded"}
                </p>
                <p className="mt-3 text-sm text-muted">
                  {contact.phone || "No mobile number recorded"}
                </p>
              </>
            )}
          </div>
        ) : (
          <EmptyDetail>The billing contact record is unavailable.</EmptyDetail>
        )}
      </DetailSection>

      <DetailSection
        title="Students"
        description="Students whose charges roll into this family billing account."
      >
        <div className="space-y-1">
          {students.map(({ id, person }) => (
            <Link
              key={id}
              href={`/schools/${schoolId}/students/${id}`}
              className="flex items-center justify-between border-b border-line py-5 first:pt-0 hover:text-brand"
            >
              <span>{name(person)}</span>
              <span className="text-brand">→</span>
            </Link>
          ))}
          {!students.length ? (
            <EmptyDetail>No students are linked to this account.</EmptyDetail>
          ) : null}
        </div>
      </DetailSection>

      {canManagePayments ? (
        <details className="mt-6 rounded-control bg-surface-raised/45 px-5 py-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium marker:hidden">
            <span>
              {serviceLocationResult.data
                ? "Home address saved"
                : "+ Add a home address"}
            </span>
            <span className="text-brand">Manage →</span>
          </summary>
          <p className="mt-4 text-sm leading-6 text-muted">
            Used only for lessons scheduled at the student’s home.
          </p>
          <ServiceLocationForm
            schoolId={schoolId}
            billingAccountId={billingAccountId}
            location={serviceLocationResult.data}
          />
        </details>
      ) : null}

      <div id="billing-history" className="scroll-mt-6">
        <DetailSection
          title="Invoices"
          description="Draft, active, and completed invoices. A service month may have more than one invoice when lessons are intentionally billed later."
        >
          <ScrollToInvoice invoiceId={selectedPeriodId} />
          <div className="space-y-7">
            {canManagePayments ? (
              <div className="flex flex-col items-start gap-4 rounded-control bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-display text-2xl">Prepare an invoice</p>
                  <p className="mt-2 max-w-lg text-sm leading-6 text-muted">
                    Choose a service month. Nothing is sent or charged until you
                    review, lock, and request approval.
                  </p>
                </div>
                <BillingDraftForm
                  schoolId={schoolId}
                  billingAccountId={billingAccountId}
                  defaultMonth={currentMonth}
                  initialOpen={prepareInvoice === "1"}
                />
              </div>
            ) : null}
            {billing && billingMessages[billing] ? (
              <p
                role="status"
                className={`border-l-2 pl-4 text-sm leading-6 ${billing === "prepared" ? "border-brand text-ink" : "border-danger text-danger"}`}
              >
                {billingMessages[billing]}
              </p>
            ) : null}
            <div className="space-y-4">
              {(periodsResult.data ?? []).map((billingPeriod) => {
                const periodLines = linesByPeriod[billingPeriod.id] ?? [];
                const periodState = billingPeriodDescriptor(
                  billingPeriod.status,
                );
                const statusClass =
                  billingPeriod.status === "paid"
                    ? "border-brand/50 bg-brand text-canvas"
                    : periodState.editable
                      ? "border-ink/25 bg-ink/10 text-ink"
                      : "border-brand/30 bg-brand/10 text-brand";
                const periodSettlements =
                  settlementsByPeriod[billingPeriod.id] ?? [];
                const reversedSettlementIds = new Set(
                  periodSettlements
                    .filter(
                      (entry) =>
                        entry.entry_type === "reversal" &&
                        entry.source_entry_id,
                    )
                    .map((entry) => entry.source_entry_id),
                );
                const outsideResolved = periodSettlements
                  .filter(
                    (entry) =>
                      !reversedSettlementIds.has(entry.id) &&
                      ["external_payment", "write_off"].includes(
                        entry.entry_type,
                      ),
                  )
                  .reduce((sum, entry) => sum + entry.amount_cents, 0);
                const outsidePaid = periodSettlements
                  .filter(
                    (entry) =>
                      !reversedSettlementIds.has(entry.id) &&
                      entry.entry_type === "external_payment",
                  )
                  .reduce((sum, entry) => sum + entry.amount_cents, 0);
                const writtenOff = periodSettlements
                  .filter(
                    (entry) =>
                      !reversedSettlementIds.has(entry.id) &&
                      entry.entry_type === "write_off",
                  )
                  .reduce((sum, entry) => sum + entry.amount_cents, 0);
                const periodStripePayments = (attemptsResult.data ?? []).filter(
                  (attempt) =>
                    attempt.billing_period_id === billingPeriod.id &&
                    attempt.status === "succeeded",
                );
                const periodStripeRefunds = periodStripePayments.flatMap(
                  (attempt) => refundsByAttempt[attempt.id] ?? [],
                );
                const periodOutstanding = Math.max(
                  billingPeriod.amount_due_cents -
                    periodStripePayments.reduce(
                      (sum, attempt) => sum + attempt.amount_cents,
                      0,
                    ) -
                    outsideResolved,
                  0,
                );
                return (
                  <details
                    id={`invoice-${billingPeriod.id}`}
                    key={billingPeriod.id}
                    open={
                      billingPeriod.id === selectedPeriodId ||
                      latestApprovalByPeriod.get(billingPeriod.id)
                        ?.approval_status === "rejected"
                    }
                    className={`group scroll-mt-24 rounded-card border p-5 transition sm:p-6 ${billingPeriod.status === "paid" ? "border-line/60 bg-surface/45 text-muted hover:bg-surface/65 open:bg-surface/65" : latestApprovalByPeriod.get(billingPeriod.id)?.approval_status === "rejected" ? "border-danger/50 bg-danger/5 open:bg-surface-raised" : "border-line bg-surface open:border-brand/40 open:bg-surface-raised"}`}
                  >
                    <summary className="grid cursor-pointer list-none grid-cols-[1fr_auto] items-start gap-4 marker:hidden">
                      <div>
                        <p className="font-display text-2xl">
                          {billingPeriod.label}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`rounded-full border px-2.5 py-1 font-semibold uppercase tracking-[0.08em] ${latestApprovalByPeriod.get(billingPeriod.id)?.approval_status === "rejected" ? "border-danger/60 bg-danger/10 text-danger" : statusClass}`}
                          >
                            {latestApprovalByPeriod.get(billingPeriod.id)
                              ?.approval_status === "rejected"
                              ? "Sent back for review"
                              : periodState.label}
                          </span>
                          {failedPaymentPeriods.has(billingPeriod.id) &&
                          billingPeriod.status !== "paid" ? (
                            <span className="rounded-full border border-danger/60 bg-danger/10 px-2.5 py-1 font-semibold uppercase tracking-[0.08em] text-danger">
                              Payment failed
                            </span>
                          ) : null}
                          <span className="text-muted">
                            {formatCompactDate(billingPeriod.period_start)}–
                            {formatCompactDate(billingPeriod.period_end)}
                          </span>
                          <span className="text-muted">
                            · {periodLines.length} lines
                          </span>
                        </div>
                      </div>
                      <div className="flex items-start gap-3 text-right">
                        <div>
                          <p className="text-lg">
                            {money(
                              billingPeriod.amount_due_cents,
                              billingPeriod.currency,
                            )}
                          </p>
                          <p className="mt-1 text-xs font-medium text-muted">
                            {(paidByPeriod[billingPeriod.id] ?? 0) +
                              outsidePaid >
                            0
                              ? `${money((paidByPeriod[billingPeriod.id] ?? 0) + outsidePaid, billingPeriod.currency)} received${outsidePaid ? " · includes outside payment" : ""}`
                              : writtenOff
                                ? `${money(writtenOff, billingPeriod.currency)} written off`
                                : "Not paid"}
                          </p>
                        </div>
                        <MdExpandMore
                          aria-hidden="true"
                          className="mt-1 text-xl text-muted transition group-open:rotate-180"
                        />
                      </div>
                    </summary>
                    <div className="mt-6 border-t border-line pt-2">
                      {periodLines.map((line) => {
                        const metadata =
                          line.metadata &&
                          typeof line.metadata === "object" &&
                          !Array.isArray(line.metadata)
                            ? line.metadata
                            : {};
                        const disposition =
                          "disposition" in metadata &&
                          typeof metadata.disposition === "string"
                            ? metadata.disposition
                            : line.source_type.replaceAll("_", " ");
                        return (
                          <div
                            key={line.id}
                            className="grid gap-2 border-t border-line py-4 first:border-t-0 sm:grid-cols-[1fr_auto] sm:gap-6"
                          >
                            <div>
                              <p className="text-sm">{line.description}</p>
                              <p className="mt-1 text-xs text-muted">
                                {lineServiceWhen(line)} ·{" "}
                                <span className="uppercase">
                                  {line.source_type === "manual_adjustment"
                                    ? "owner adjustment"
                                    : disposition}
                                </span>
                              </p>
                              {canManagePayments &&
                              periodState.editable &&
                              line.source_type === "manual_adjustment" ? (
                                <div className="mt-2">
                                  <BillingAdjustmentRemove
                                    schoolId={schoolId}
                                    billingAccountId={billingAccountId}
                                    billingPeriodId={billingPeriod.id}
                                    adjustmentId={line.id}
                                  />
                                </div>
                              ) : null}
                              {canManagePayments &&
                              periodState.editable &&
                              (line.source_type === "lesson" ||
                                line.source_type === "lesson_series") ? (
                                <BillingLineDefer
                                  schoolId={schoolId}
                                  billingAccountId={billingAccountId}
                                  billingPeriodId={billingPeriod.id}
                                  lineItemId={line.id}
                                  description={line.description}
                                />
                              ) : null}
                            </div>
                            <p
                              className={`text-sm sm:text-right ${(line.amount_cents ?? 0) < 0 ? "text-brand" : ""}`}
                            >
                              {money(
                                line.amount_cents ?? 0,
                                billingPeriod.currency,
                              )}
                            </p>
                          </div>
                        );
                      })}
                      {!periodLines.length ? (
                        <EmptyDetail>No line items are recorded.</EmptyDetail>
                      ) : null}
                      {latestApprovalByPeriod.get(billingPeriod.id)
                        ?.approval_status === "rejected" ? (
                        <div className="my-5 rounded-control border-2 border-danger bg-danger/10 p-5">
                          <p className="text-xs font-bold uppercase tracking-[0.14em] text-danger">
                            This invoice was sent back for review
                          </p>
                          <p className="mt-3 text-sm">
                            {payerReviewReasonLabel(
                              latestApprovalByPeriod.get(billingPeriod.id)
                                ?.rejection_reason_code,
                            )}
                          </p>
                          {latestApprovalByPeriod.get(billingPeriod.id)
                            ?.rejection_note ? (
                            <p className="mt-2 text-sm leading-6 text-muted">
                              “
                              {
                                latestApprovalByPeriod.get(billingPeriod.id)
                                  ?.rejection_note
                              }
                              ”
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                      {canManagePayments && periodState.editable ? (
                        <InvoiceCollectionMethodControl
                          schoolId={schoolId}
                          billingAccountId={billingAccountId}
                          billingPeriodId={billingPeriod.id}
                          value={
                            billingPeriod.collection_method === "outside_only"
                              ? "outside_only"
                              : "stripe_or_outside"
                          }
                        />
                      ) : null}
                      {canManagePayments && periodState.editable ? (
                        <BillingAdjustmentForm
                          schoolId={schoolId}
                          billingAccountId={billingAccountId}
                          billingPeriodId={billingPeriod.id}
                          outstandingLessons={outstandingLessonChoices}
                        />
                      ) : null}
                      {canManagePayments &&
                      periodState.editable &&
                      billingPeriod.amount_due_cents > 0 ? (
                        <div className="border-t border-line pt-5">
                          <p className="max-w-lg text-xs leading-5 text-muted">
                            Lock only after reviewing every line. Locking
                            freezes this exact amount before it is sent to the
                            payer.
                          </p>
                          <BillingPeriodLock
                            schoolId={schoolId}
                            billingAccountId={billingAccountId}
                            billingPeriodId={billingPeriod.id}
                          />
                        </div>
                      ) : null}
                      {canManagePayments &&
                      billingPeriod.status === "locked" &&
                      !latestApprovalByPeriod.get(billingPeriod.id) ? (
                        <BillingPeriodUnlock
                          schoolId={schoolId}
                          billingAccountId={billingAccountId}
                          billingPeriodId={billingPeriod.id}
                        />
                      ) : null}
                      {canManagePayments &&
                      billingPeriod.status === "approval_pending" &&
                      latestApprovalByPeriod.get(billingPeriod.id)
                        ?.approval_status === "pending" ? (
                        <BillingPeriodRevise
                          schoolId={schoolId}
                          billingAccountId={billingAccountId}
                          billingPeriodId={billingPeriod.id}
                        />
                      ) : null}
                      {canManagePayments &&
                      periodState.canSendApproval &&
                      billingPeriod.amount_due_cents > 0 &&
                      readinessByPeriod.get(billingPeriod.id)
                        ?.authorization_source !== "active_mandate" ? (
                        <BillingApprovalEmail
                          schoolId={schoolId}
                          billingAccountId={billingAccountId}
                          billingPeriodId={billingPeriod.id}
                          latestStatus={latestEmailStatusByPeriod.get(
                            billingPeriod.id,
                          )}
                          latestRecipientEmail={latestEmailRecipientByPeriod.get(
                            billingPeriod.id,
                          )}
                          payerEmail={contact?.email ?? ""}
                          approvalStatus={
                            latestApprovalByPeriod.get(billingPeriod.id)
                              ?.approval_status
                          }
                          approvedAt={
                            latestApprovalByPeriod.get(billingPeriod.id)
                              ?.approved_at
                          }
                        />
                      ) : null}
                      {canManagePayments &&
                      (latestApprovalByPeriod.get(billingPeriod.id)
                        ?.approval_status === "approved" ||
                        readinessByPeriod.get(billingPeriod.id)
                          ?.authorization_source === "active_mandate") &&
                      [
                        "approved",
                        "payment_failed",
                        "collecting",
                        "paid",
                      ].includes(billingPeriod.status) ? (
                        <InvoicePaymentCollection
                          schoolId={schoolId}
                          billingAccountId={billingAccountId}
                          billingPeriodId={billingPeriod.id}
                          amount={money(
                            billingPeriod.amount_due_cents,
                            billingPeriod.currency,
                          )}
                          amountCents={billingPeriod.amount_due_cents}
                          currency={billingPeriod.currency}
                          hasPaymentMethod={hasActivePaymentMethod}
                          initialStatus={billingPeriod.status}
                          initialAttempt={
                            latestAttemptByPeriod.get(billingPeriod.id)
                              ? {
                                  id: latestAttemptByPeriod.get(
                                    billingPeriod.id,
                                  )!.id,
                                  status: latestAttemptByPeriod.get(
                                    billingPeriod.id,
                                  )!.status,
                                  failureMessage: latestAttemptByPeriod.get(
                                    billingPeriod.id,
                                  )!.failure_message,
                                  usesSavedMethod: Boolean(
                                    latestAttemptByPeriod.get(billingPeriod.id)!
                                      .payment_method_id,
                                  ),
                                  hostedLinkOpen: openCheckoutAttemptIds.has(
                                    latestAttemptByPeriod.get(billingPeriod.id)!
                                      .id,
                                  ),
                                }
                              : null
                          }
                          initialSettlements={periodSettlements.map(
                            (entry) => ({
                              id: entry.id,
                              entryType: entry.entry_type,
                              method: entry.method,
                              amountCents: entry.amount_cents,
                              occurredAt: entry.occurred_at,
                              reference: entry.reference,
                              note: entry.note,
                              sourceEntryId: entry.source_entry_id,
                            }),
                          )}
                          initialOutstandingCents={periodOutstanding}
                          stripePayments={periodStripePayments.map(
                            (attempt) => ({
                              id: attempt.id,
                              amountCents: attempt.amount_cents,
                              succeededAt: attempt.created_at,
                            }),
                          )}
                          stripeRefunds={periodStripeRefunds.map((refund) => ({
                            id: refund.id,
                            paymentAttemptId: refund.payment_attempt_id,
                            amountCents: refund.amount_cents,
                            status: refund.status,
                            reason: refund.reason,
                            createdAt: refund.created_at,
                          }))}
                          collectionMethod={
                            billingPeriod.collection_method === "outside_only"
                              ? "outside_only"
                              : "stripe_or_outside"
                          }
                          hasLocalOfferingLines={periodLines.some((line) => {
                            const metadata =
                              line.metadata &&
                              typeof line.metadata === "object" &&
                              !Array.isArray(line.metadata)
                                ? line.metadata
                                : {};
                            const state =
                              "offering_catalog_state_at_lock" in metadata
                                ? metadata.offering_catalog_state_at_lock
                                : null;
                            return (
                              state === "local_only" ||
                              state === "legacy_unsynced"
                            );
                          })}
                          automaticPayment={
                            readinessByPeriod.get(billingPeriod.id)
                              ?.authorization_source === "active_mandate"
                          }
                        />
                      ) : null}
                      {canManagePayments &&
                      readinessByPeriod.get(billingPeriod.id)
                        ?.authorization_source === "active_mandate" &&
                      billingPeriod.status === "locked" ? (
                        <p className="mt-5 rounded-control bg-brand/10 p-4 text-sm leading-6 text-brand">
                          Automatic payment is authorized. Common Time will send
                          the itemized notice automatically, wait{" "}
                          {
                            readinessByPeriod.get(billingPeriod.id)!
                              .advance_notice_days
                          }{" "}
                          days after confirmed delivery, and then charge the
                          saved card.
                        </p>
                      ) : null}
                    </div>
                  </details>
                );
              })}
              {archivedPeriodsResult.count ? (
                <div className="pt-1">
                  <BillingArchive
                    periods={(archivedPeriodsResult.data ?? []).map(
                      (archived) => ({
                        id: archived.id,
                        label: archived.label,
                        period_start: archived.period_start,
                        period_end: archived.period_end,
                        amount_due_cents: archived.amount_due_cents,
                        currency: archived.currency,
                        paid_at: archived.paid_at,
                      }),
                    )}
                    lines={billingLines
                      .filter((line) =>
                        (archivedPeriodsResult.data ?? []).some(
                          (archived) => archived.id === line.billing_period_id,
                        ),
                      )
                      .map((line) => ({
                        id: line.id,
                        billing_period_id: line.billing_period_id,
                        description: line.description,
                        service_label: lineServiceWhen(line),
                        amount_cents: line.amount_cents ?? 0,
                      }))}
                    totalCount={archivedPeriodsResult.count}
                  />
                </div>
              ) : null}
              {!(periodsResult.data ?? []).length &&
              !archivedPeriodsResult.count ? (
                <EmptyDetail>
                  No billing periods have been prepared.
                </EmptyDetail>
              ) : null}
            </div>
          </div>
        </DetailSection>
      </div>

      <div id="payment-methods" className="scroll-mt-6">
        <DetailSection
          title="Payment methods"
          description="Safe provider references only. Common Time never stores card numbers or bank credentials."
        >
          <div className="space-y-5">
            {card === "complete" ? (
              <p className="border-l-2 border-brand pl-4 text-sm text-ink">
                Stripe received the setup. The saved method will appear here
                after verified webhook reconciliation.
              </p>
            ) : null}
            {card === "canceled" ? (
              <p className="border-l-2 border-line pl-4 text-sm text-muted">
                Card setup was canceled. Nothing was saved.
              </p>
            ) : null}
            {card === "error" ? (
              <p className="border-l-2 border-danger pl-4 text-sm text-danger">
                Secure card setup could not start. No card information was
                collected.
              </p>
            ) : null}
            {(methodsResult.data ?? []).map((method) => (
              <div
                key={method.id}
                className="grid gap-4 border-b border-line pb-5 last:border-0 sm:grid-cols-[1fr_auto]"
              >
                <div>
                  <p className="capitalize">
                    {method.brand ?? "Payment method"}
                    {method.last_four ? ` ending in ${method.last_four}` : ""}
                  </p>
                  {method.exp_month && method.exp_year ? (
                    <p className="mt-2 text-xs text-muted">
                      Expires {method.exp_month}/{method.exp_year}
                    </p>
                  ) : null}
                  <span className="mt-3 block text-xs uppercase tracking-[0.14em] text-brand">
                    {method.is_default ? "Default" : method.status}
                  </span>
                </div>
                {canManagePayments && method.status !== "detached" ? (
                  <div className="grid w-full gap-3 sm:w-40">
                    {method.status === "active" && !method.is_default ? (
                      <PaymentMethodDefault
                        schoolId={schoolId}
                        billingAccountId={billingAccountId}
                        paymentMethodId={method.id}
                      />
                    ) : null}
                    <PaymentMethodRemove
                      schoolId={schoolId}
                      billingAccountId={billingAccountId}
                      paymentMethodId={method.id}
                    />
                  </div>
                ) : null}
              </div>
            ))}
            {!(methodsResult.data ?? []).length ? (
              <EmptyDetail>No payment method has been set up.</EmptyDetail>
            ) : null}
            {canManagePayments ? (
              <CardSetupControls
                schoolId={schoolId}
                billingAccountId={billingAccountId}
                activeMethodCount={activePaymentMethodCount}
                disabled={!stripeReady}
              />
            ) : null}
            {canManagePayments && hasActivePaymentMethod ? (
              <AutomaticPaymentRequest
                schoolId={schoolId}
                billingAccountId={billingAccountId}
                active={autoChargeActive}
              />
            ) : null}
            {canManagePayments && (setupRequestsResult.data ?? []).length ? (
              <div className="border-t border-line pt-5">
                <p className="text-xs uppercase tracking-[0.14em] text-muted">
                  Recent setup activity
                </p>
                <div className="mt-3 space-y-2">
                  {(setupRequestsResult.data ?? []).map((request) => (
                    <p
                      key={request.id}
                      className="flex justify-between gap-4 text-xs text-muted"
                    >
                      <span>
                        {new Date(request.created_at).toLocaleString()}
                      </span>
                      <span className="uppercase text-brand">
                        {request.status}
                      </span>
                    </p>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </DetailSection>
      </div>
    </main>
  );
}
