import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminRequests } from "@/features/admin/requests";

export const metadata: Metadata = { title: "Requests" };

export default function Page() {
  return (
    <Suspense>
      <AdminRequests />
    </Suspense>
  );
}
