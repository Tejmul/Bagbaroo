import type { Metadata } from "next";
import { Suspense } from "react";
import { TemplatePage } from "@/features/admin/template";

export const metadata: Metadata = { title: "Quotation template" };

export default function Page() {
  return (
    <Suspense>
      <TemplatePage />
    </Suspense>
  );
}
