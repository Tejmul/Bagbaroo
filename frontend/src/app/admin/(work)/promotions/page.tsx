import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPromotions } from "@/features/admin/promotions";

export const metadata: Metadata = { title: "Promotions" };

export default function Page() {
  return (
    <Suspense>
      <AdminPromotions />
    </Suspense>
  );
}
