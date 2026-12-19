import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminMessages } from "@/features/admin/messages";

export const metadata: Metadata = { title: "Messages" };

export default function Page() {
  return (
    <Suspense>
      <AdminMessages />
    </Suspense>
  );
}
