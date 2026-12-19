import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPackages } from "@/features/admin/packages";

export const metadata: Metadata = { title: "Packages" };

export default function Page() {
  return (
    <Suspense>
      <AdminPackages />
    </Suspense>
  );
}
