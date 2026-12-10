import { notFound, redirect } from "next/navigation";
import { SetupHeader } from "@/components/school-setup/setup-header";
import { FocusedModal } from "@/components/ui/focused-modal";
import { loadMySchoolCapabilities } from "@/lib/auth/school-capabilities";
import { createClient } from "@/lib/supabase/server";
import { archiveProduct, setProductCatalogMode, updateSchoolBillingTiming } from "./actions";
import { ProductForm } from "./product-form";
import { AppSelect } from "@/components/ui/app-select";
import { PlaceForm } from "../places/place-form";
import { archivePlace } from "../places/actions";

export const dynamic = "force-dynamic";

export default async function ProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolId: string }>;
  searchParams: Promise<{ created?: string; archived?: string; error?: string; billing?: string; catalog?: string; reference?: string; roomCreated?: string; roomArchived?: string; roomError?: string }>;
}) {
  const { schoolId } = await params;
  const { created, archived, error, billing, catalog, reference, roomCreated, roomArchived, roomError } = await searchParams;
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const profileId = authData?.claims?.sub;
  if (!profileId) redirect(`/login?next=/schools/${schoolId}/products`);

  const [{ data: school }, { data: membership }, { data: products }, { data: rooms }, capabilities] = await Promise.all([
    supabase.from("schools").select("id, name, billing_timing_default, billing_day, payer_review_days, intended_charge_day").eq("id", schoolId).maybeSingle(),
    supabase.from("school_members").select("role").eq("school_id", schoolId).eq("profile_id", profileId).eq("status", "active").maybeSingle(),
    supabase.from("service_products").select("id, name, format, duration_minutes, pricing_model, price_cents, currency, capacity, status, billing_timing_override, stripe_sync_status").eq("school_id", schoolId).order("status").order("name"),
    supabase.from("lesson_places").select("id,name,details,status,created_by").eq("school_id",schoolId).eq("kind","school").order("status").order("name"),
    loadMySchoolCapabilities(schoolId),
  ]);

  if (!school || !membership) notFound();
  const canManage = capabilities.has("school.products.manage");
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-5 py-10 sm:px-8 sm:py-section">
      <SetupHeader schoolId={schoolId} schoolName={school.name} active="offerings" />
      <p className="mt-5 text-sm leading-6 text-muted">Define the lessons and classes your school offers. Enrollment terms will snapshot these defaults later.</p>

      {created ? <p className="mt-5 rounded-control bg-surface-raised px-4 py-3 text-sm text-brand">Offering created.</p> : null}
      {archived ? <p className="mt-5 rounded-control bg-surface-raised px-4 py-3 text-sm text-brand">Offering archived.</p> : null}
      {error ? <p className="mt-5 rounded-control bg-surface-raised px-4 py-3 text-sm text-danger">The offering could not be archived. Nothing changed.</p> : null}
      {catalog ? <p className={`mt-5 rounded-control bg-surface-raised px-4 py-3 text-sm ${["local","synced","unchanged"].includes(catalog) ? "text-brand" : "text-danger"}`}>{catalog === "local" ? "This offering now stays local to Common Time. Its prior Stripe catalog entry was deactivated; invoice history was preserved." : catalog === "synced" ? "Offering synchronized with Stripe for future use." : catalog === "unchanged" ? "The offering already uses that catalog setting." : catalog === "connect-stripe" ? "Connect Stripe before synchronizing this offering. It remains available locally." : catalog === "reconcile" ? `Stripe may have accepted part of the catalog change. Do not retry yet${reference ? ` · reference ${reference}` : ""}.` : "The catalog setting could not be changed. Nothing was intentionally changed."}</p> : null}
      {billing ? <p className={`mt-5 rounded-control bg-surface-raised px-4 py-3 text-sm ${billing === "saved" ? "text-brand" : "text-danger"}`}>{billing === "saved" ? "Billing reminder rhythm saved." : billing === "invalid" ? "Check the billing reminder choices." : "The billing reminder rhythm could not be saved."}</p> : null}

      {canManage ? <section className="ui-card mt-6 grid gap-8 p-6 md:grid-cols-[1fr_2fr] md:gap-12 md:p-8">
        <div><h2 className="font-display text-3xl">Billing reminders</h2><p className="mt-3 text-sm leading-6 text-muted">Set your school’s usual rhythm. These choices guide reminders only—you can prepare or collect any invoice whenever you choose.</p></div>
        <form action={updateSchoolBillingTiming.bind(null, schoolId)} className="grid gap-7 sm:grid-cols-3">
          <label className="sm:col-span-3"><span className="text-xs text-muted">When should Common Time normally remind you to invoice?</span><AppSelect name="billing_timing_default" defaultValue={school.billing_timing_default} className="mt-2 w-full border-b border-line bg-transparent py-3"><option value="before_service">Before lessons happen</option><option value="after_service">After lessons happen</option></AppSelect><span className="mt-2 block text-xs leading-5 text-muted">An individual offering can use a different reminder rhythm. Neither choice limits when you can invoice.</span></label>
          <label><span className="text-xs text-muted">Invoice reminder day</span><input name="billing_day" type="number" min={1} max={28} defaultValue={school.billing_day} className="mt-2 w-full border-b border-line bg-transparent py-3" /><span className="mt-1 block text-xs leading-5 text-muted">Monthly reminder to review invoices.</span></label>
          <label><span className="text-xs text-muted">Usual payer review window</span><input name="payer_review_days" type="number" min={1} max={14} defaultValue={school.payer_review_days} className="mt-2 w-full border-b border-line bg-transparent py-3" /><span className="mt-1 block text-xs leading-5 text-muted">days of planning time</span></label>
          <label><span className="text-xs text-muted">Collection reminder day</span><input name="intended_charge_day" type="number" min={1} max={28} defaultValue={school.intended_charge_day} className="mt-2 w-full border-b border-line bg-transparent py-3" /><span className="mt-1 block text-xs leading-5 text-muted">Reminder for approved unpaid invoices.</span></label>
          <div className="sm:col-span-3"><button className="rounded-control bg-brand px-4 py-2.5 text-sm text-surface transition hover:opacity-90">Save reminder rhythm</button></div>
        </form>
      </section> : null}

      <section className="ui-card mt-6 grid gap-8 p-6 md:grid-cols-[1fr_2fr] md:gap-12 md:p-8">
        <div>
          <h2 className="font-display text-3xl font-normal">Current offerings</h2>
          <p className="mt-3 text-sm text-muted">{products?.filter((product) => product.status === "active").length ?? 0} active</p>
        </div>
        <div>
          {products?.length ? products.map((product) => (
            <article key={product.id} className="grid gap-4 border-t border-line py-5 first:border-t-0 md:grid-cols-[1fr_auto]">
              <div>
                <h3 className="text-lg">{product.name}</h3>
                <p className="mt-2 text-sm text-muted">
                  {product.format === "private_lesson" ? "Private" : `Group · ${product.capacity} seats`} · {product.duration_minutes} min
                </p>
                <p className="mt-1 text-sm text-muted">
                  {money.format(product.price_cents / 100)} per lesson
                </p>
                <p className="mt-1 text-xs text-muted">{product.billing_timing_override === "before_service" ? "Reminder rhythm: before lessons" : product.billing_timing_override === "after_service" ? "Reminder rhythm: after lessons" : `School reminder rhythm: ${school.billing_timing_default === "before_service" ? "before lessons" : "after lessons"}`}</p>
                <p className={`mt-1 text-xs ${product.stripe_sync_status === "reconciliation_required" ? "text-danger" : "text-brand"}`}>
                  {product.stripe_sync_status === "synced" ? "Stripe catalog · synchronized" : product.stripe_sync_status === "local_only" ? "Common Time catalog · kept local" : product.stripe_sync_status === "reconciliation_required" ? "Catalog change needs review" : "Common Time catalog · not yet synchronized"}
                </p>
                {canManage && product.status === "active" ? <details className="mt-3 text-xs"><summary className="cursor-pointer text-muted hover:text-ink">Advanced payment settings</summary><div className="mt-3 rounded-control border border-line bg-surface-raised p-3"><p className="leading-5 text-muted">Catalog placement does not control how an invoice is collected. A local offering can still be part of a complete Stripe invoice payment.</p>{product.stripe_sync_status === "synced" ? <form action={setProductCatalogMode.bind(null, schoolId, product.id, "local_only")}><button className="mt-3 text-brand underline-offset-4 hover:underline">Keep this offering local</button></form> : product.stripe_sync_status !== "reconciliation_required" ? <form action={setProductCatalogMode.bind(null, schoolId, product.id, "synced")}><button className="mt-3 text-brand underline-offset-4 hover:underline">Synchronize with Stripe</button></form> : null}</div></details> : null}
              </div>
              {canManage && product.status === "active" ? (
                <form action={archiveProduct.bind(null, schoolId, product.id)}>
                  <button className="text-xs text-muted hover:text-ink">Archive</button>
                </form>
              ) : <span className="text-xs capitalize text-muted">{product.status}</span>}
            </article>
          )) : <p className="text-sm text-muted">No lessons or classes yet. Define the first offering below.</p>}
        </div>
      </section>

      {canManage ? <section className="mt-6 flex flex-col items-start gap-5 px-1 py-6 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div><h2 className="font-display text-3xl font-normal">Expand your offerings.</h2><p className="mt-2 text-sm text-muted">Define a new lesson or class in a focused form.</p></div>
        <FocusedModal triggerLabel="Add offering +" eyebrow="Lessons and classes" title="New offering." description="Set what the lesson includes, how long it lasts, and its price."><ProductForm schoolId={schoolId} /></FocusedModal>
      </section> : null}

      <section id="lesson-places" className="ui-card mt-6 scroll-mt-6 grid gap-8 p-6 md:grid-cols-[1fr_2fr] md:gap-12 md:p-8">
        <div><h2 className="font-display text-3xl">Lesson places</h2><p className="mt-3 text-sm leading-6 text-muted">Name the rooms used for lessons at your school. Student home and Online are always available when scheduling.</p></div>
        <div>{roomCreated ? <p className="mb-4 text-sm text-brand">Room added.</p> : null}{roomArchived ? <p className="mb-4 text-sm text-brand">Room archived.</p> : null}{roomError ? <p className="mb-4 text-sm text-danger">The room could not be archived.</p> : null}
          {(rooms ?? []).length ? (rooms ?? []).map((room)=><article key={room.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-5 border-t border-line py-4 first:border-t-0"><div className="min-w-0 break-words"><p>{room.name}</p>{room.details?<p className="mt-1 text-sm text-muted">{room.details}</p>:null}{room.status==="archived"?<p className="mt-1 text-xs text-muted">Archived</p>:null}</div>{room.status==="active"&&(capabilities.has("school.places.manage")||room.created_by===profileId)?<form action={archivePlace.bind(null,schoolId,room.id)}><button className="text-xs text-muted hover:text-ink">Archive</button></form>:null}</article>) : <p className="text-sm text-muted">No school rooms added yet.</p>}
          {capabilities.has("school.places.create")?<div className="mt-5"><FocusedModal triggerLabel="Add room +" eyebrow="Lesson places" title="Add a room" description="Name a studio, classroom, or other space at your school."><PlaceForm schoolId={schoolId}/></FocusedModal></div>:null}
        </div>
      </section>

    </main>
  );
}
