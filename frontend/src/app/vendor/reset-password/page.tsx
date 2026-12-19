import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPassword } from "@/features/auth/vendor-links";

export const metadata: Metadata = { title: "Reset password" };

export default function Page() {
  return (
    <Suspense>
      <ResetPassword />
    </Suspense>
  );
}
