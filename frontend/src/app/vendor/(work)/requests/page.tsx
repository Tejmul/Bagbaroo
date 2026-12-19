import type { Metadata } from "next";
import { Suspense } from "react";
import { RequestList } from "@/features/vendor/request-list";

export const metadata: Metadata = { title: "Requests" };

export default function Page() {
  return (
    <Suspense>
      <RequestList />
    </Suspense>
  );
}
