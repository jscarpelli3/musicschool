import { notFound, redirect } from "next/navigation";
import { SmartTransferWorkspace } from "@/components/imports/smart-transfer-workspace";
import { SetupHeader } from "@/components/school-setup/setup-header";
import { loadMySchoolCapabilities } from "@/lib/auth/school-capabilities";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Smart transfer · Common Time", robots: { index: false, follow: false } };

export default async function SmartTransferPage({ params }: { params: Promise<{ schoolId: string }> }) {
  const { schoolId } = await params;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims?.sub) redirect(`/login?next=/schools/${schoolId}/transfer`);
  const [{ data: school }, { data: membership }, capabilities] = await Promise.all([
    supabase.from("schools").select("id,name").eq("id", schoolId).maybeSingle(),
    supabase.from("school_members").select("role").eq("school_id", schoolId).eq("profile_id", auth.claims.sub).eq("status", "active").maybeSingle(),
    loadMySchoolCapabilities(schoolId),
  ]);
  if (!school || !membership) notFound();
  if (!capabilities.has("school.setup.manage")) redirect(`/schools/${schoolId}`);
  return <main className="mx-auto min-h-screen w-full min-w-0 max-w-6xl overflow-x-clip px-5 py-10 sm:px-8 sm:py-section">
    <SetupHeader schoolId={schoolId} schoolName={school.name} active="transfer" />
    <SmartTransferWorkspace />
  </main>;
}
