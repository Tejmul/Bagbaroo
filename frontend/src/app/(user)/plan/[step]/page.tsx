import type { Metadata } from "next";
import { Suspense } from "react";
import { Wizard } from "@/features/wizard/wizard";

export const metadata: Metadata = { title: "Plan a trip" };

export default async function Page({ params }: PageProps<"/plan/[step]">) {
  const { step } = await params;
  return (
    <Suspense>
      <Wizard step={Number(step)} />
    </Suspense>
  );
}
