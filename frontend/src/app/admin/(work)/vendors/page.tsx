import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminVendors } from "@/features/admin/vendors";

export const metadata: Metadata = { title: "Vendors" };

export default function Page() {
  return (
    <Suspense>
      <AdminVendors />
    </Suspense>
  );
}
