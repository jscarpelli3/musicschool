import { CommonTimeLoader } from "@/components/ui/common-time-loader";

export default function SchoolLoading() {
  return <main data-full-page-loading className="fixed inset-0 z-[40] grid min-h-dvh place-items-center overflow-hidden bg-canvas px-5 sm:left-72">
    <CommonTimeLoader label="Getting the next page ready…" />
  </main>;
}
