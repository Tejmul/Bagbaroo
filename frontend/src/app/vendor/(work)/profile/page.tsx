import type { Metadata } from "next";
import { Suspense } from "react";
import { CompanyProfile } from "@/features/vendor/profile";

export const metadata: Metadata = { title: "Company profile" };

export default function Page() {
  return (
    <Suspense>
      <CompanyProfile />
    </Suspense>
  );
}
