import type { Metadata } from "next";
import { Suspense } from "react";
import { VendorCatalogue } from "@/features/vendor/catalogue";

export const metadata: Metadata = { title: "Packages and offers" };

export default function Page() {
  return (
    <Suspense>
      <VendorCatalogue />
    </Suspense>
  );
}
