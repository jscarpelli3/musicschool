import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { loadMySchoolCapabilities } from "@/lib/auth/school-capabilities";
import { lessonOutcomeDescriptor } from "@/lib/domain/state-descriptors";
import { personDisplayName } from "@/lib/people/display-name";
import { lessonEventDescriptor } from "@/lib/scheduling/lesson-domain-contracts";
import { lessonPlaceLabel } from "@/lib/scheduling/lesson-place-label";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function TeacherStudentPage({ params }: {
  params: Promise<{ schoolId: string; studentId: string }>;
}) {
  const { schoolId, studentId } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const profileId = auth?.claims?.sub;
  if (!profileId) redirect(`/login?next=/schools/${schoolId}/teacher/students/${studentId}`);

  const [{ data: school }, { data: membership }, { data: teacher }, capabilities] = await Promise.all([
    supabase.from("schools").select("id,name,timezone").eq("id", schoolId).maybeSingle(),
    supabase.from("school_members").select("role").eq("school_id", schoolId).eq("profile_id", profileId).eq("status", "active").maybeSingle(),
    supabase.from("people").select("id,first_name,last_name,preferred_name").eq("school_id", schoolId).eq("profile_id", profileId).eq("status", "active").maybeSingle(),
    loadMySchoolCapabilities(schoolId),
  ]);
  if (!school || !membership || !teacher) notFound();
  if (!capabilities.has("teacher.workspace.use")) redirect(`/schools/${schoolId}`);

  const { data: lessons, error: lessonError } = await supabase
    .from("lesson_events")
    .select("id,student_id,product_id,instrument_id,place_id,starts_at,ends_at,status,outcome,staff_notes,family_notes,notes")
    .eq("school_id", schoolId)
    .eq("teacher_id", teacher.id)
    .eq("student_id", studentId)
    .order("starts_at", { ascending: false })
    .limit(48);
  if (lessonError) throw new Error("This student’s teaching history could not be loaded.");
  if (!lessons?.length) notFound();

  const [{ data: student }, { data: studentRecord }] = await Promise.all([
    supabase.from("people").select("id,first_name,last_name,preferred_name,status").eq("school_id", schoolId).eq("id", studentId).maybeSingle(),
    supabase.from("students").select("person_id,enrollment_status").eq("school_id", schoolId).eq("person_id", studentId).maybeSingle(),
  ]);
  if (!student || !studentRecord) notFound();

  const productIds = [...new Set(lessons.map((lesson) => lesson.product_id))];
  const instrumentIds = [...new Set(lessons.flatMap((lesson) => lesson.instrument_id ? [lesson.instrument_id] : []))];
  const placeIds = [...new Set(lessons.map((lesson) => lesson.place_id))];
  const [productsResult, instrumentsResult, placesResult] = await Promise.all([
    supabase.from("service_products").select("id,name,duration_minutes").eq("school_id", schoolId).in("id", productIds),
    instrumentIds.length ? supabase.from("school_instruments").select("id,name").eq("school_id", schoolId).in("id", instrumentIds) : Promise.resolve({ data: [], error: null }),
    supabase.from("lesson_places").select("id,name,details,kind").eq("school_id", schoolId).in("id", placeIds),
  ]);
  if (productsResult.error || instrumentsResult.error || placesResult.error) throw new Error("The lesson details could not be loaded.");

  const products = new Map((productsResult.data ?? []).map((product) => [product.id, product]));
  const instruments = new Map((instrumentsResult.data ?? []).map((instrument) => [instrument.id, instrument.name]));
  const places = new Map((placesResult.data ?? []).map((place) => [place.id, place]));
  const nowMs = new Date().getTime();
  const upcoming = [...lessons].reverse().filter((lesson) => lesson.status === "scheduled" && new Date(lesson.ends_at).getTime() > nowMs);
  const completedCount = lessons.filter((lesson) => lesson.outcome === "completed").length;
  const noteCount = lessons.filter((lesson) => lesson.staff_notes?.trim() || lesson.family_notes?.trim()).length;
  const dateTime = new Intl.DateTimeFormat("en-US", { timeZone: school.timezone, weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
  const time = new Intl.DateTimeFormat("en-US", { timeZone: school.timezone, hour: "numeric", minute: "2-digit" });

  return <main className="mx-auto min-h-screen max-w-5xl px-5 py-10 sm:px-8 sm:py-section">
    <Link href={`/schools/${schoolId}/teacher#assigned-students`} className="text-sm text-brand hover:underline">← Back to your teaching day</Link>
    <header className="mt-8"><p className="text-sm text-muted">{school.name} · Assigned student</p><h1 className="mt-3 font-display text-5xl sm:text-6xl">{personDisplayName(student)}</h1><p className="mt-4 text-sm text-muted">{studentRecord.enrollment_status} enrollment · Only lessons assigned to you are shown here.</p></header>

    <section className="mt-section grid gap-3 sm:grid-cols-3" aria-label="Teaching summary">
      <div className="ui-card p-5"><p className="text-xs uppercase tracking-[0.12em] text-muted">Next lesson</p><p className="mt-3 text-sm leading-6">{upcoming[0] ? dateTime.format(new Date(upcoming[0].starts_at)) : "Nothing currently scheduled"}</p></div>
      <div className="ui-card p-5"><p className="text-xs uppercase tracking-[0.12em] text-muted">Completed</p><p className="mt-2 font-display text-4xl">{completedCount}</p></div>
      <div className="ui-card p-5"><p className="text-xs uppercase tracking-[0.12em] text-muted">Lessons with notes</p><p className="mt-2 font-display text-4xl">{noteCount}</p></div>
    </section>

    <section className="mt-section"><div><h2 className="font-display text-4xl">Teaching history</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-muted">Lesson notes stay attached to the date they came from. Family-shared notes are identified separately.</p></div>
      <div className="mt-6 grid gap-3">{lessons.map((lesson) => {
        const product = products.get(lesson.product_id);
        const place = places.get(lesson.place_id);
        const state = lesson.outcome ? lessonOutcomeDescriptor(lesson.outcome).label : lessonEventDescriptor(lesson.status).label;
        return <article key={lesson.id} className="ui-card p-5 sm:p-6">
          <div className="grid gap-2 sm:grid-cols-[11rem_1fr_auto] sm:items-start"><time className="text-sm text-muted">{dateTime.format(new Date(lesson.starts_at))}</time><div><h3 className="font-medium">{product?.name ?? "Lesson"}{product?.duration_minutes ? ` · ${product.duration_minutes} min` : ""}</h3><p className="mt-1 text-sm text-muted">{time.format(new Date(lesson.starts_at))}–{time.format(new Date(lesson.ends_at))}{lesson.instrument_id ? ` · ${instruments.get(lesson.instrument_id) ?? "Instrument"}` : ""}{place ? ` · ${lessonPlaceLabel(place)}` : ""}</p></div><span className="text-sm text-brand">{state}</span></div>
          {lesson.staff_notes?.trim() ? <div className="mt-5 border-l-2 border-line pl-4"><p className="text-xs uppercase tracking-[0.1em] text-muted">Teaching note</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{lesson.staff_notes}</p></div> : null}
          {lesson.family_notes?.trim() ? <div className="mt-5 border-l-2 border-brand pl-4"><p className="text-xs uppercase tracking-[0.1em] text-brand">Shared with family</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{lesson.family_notes}</p></div> : null}
          {!lesson.staff_notes?.trim() && !lesson.family_notes?.trim() && lesson.notes?.trim() ? <div className="mt-5 border-l-2 border-line pl-4"><p className="text-xs uppercase tracking-[0.1em] text-muted">Lesson note</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{lesson.notes}</p></div> : null}
        </article>;
      })}</div>
    </section>
  </main>;
}
