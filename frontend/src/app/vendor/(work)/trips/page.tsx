import type { Metadata } from "next";
import { Suspense } from "react";
import { VendorTripList } from "@/features/vendor/trips";

export const metadata: Metadata = { title: "Trips" };

export default function Page() {
  return (
    <Suspense>
      <VendorTripList />
    </Suspense>
  );
}
