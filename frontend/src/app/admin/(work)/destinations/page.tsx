import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminDestinations } from "@/features/admin/destinations";

export const metadata: Metadata = { title: "Destinations" };

export default function Page() {
  return (
    <Suspense>
      <AdminDestinations />
    </Suspense>
  );
}
