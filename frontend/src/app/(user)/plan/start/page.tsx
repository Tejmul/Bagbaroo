import type { Metadata } from "next";
import { Suspense } from "react";
import { StartTrip } from "@/features/wizard/start-trip";

export const metadata: Metadata = { title: "Plan a trip" };

export default function Page() {
  return (
    <Suspense>
      <StartTrip />
    </Suspense>
  );
}
