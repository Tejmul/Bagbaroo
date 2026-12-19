import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Demo } from "@/features/demo/demo";
import { DEMO } from "@/lib/config";

export const metadata: Metadata = { title: "Demo", robots: { index: false } };

/** Not part of the real website: it is there only when NEXT_PUBLIC_DEMO is on. */
export default function Page() {
  if (!DEMO) notFound();
  return <Demo />;
}
