import type { Metadata } from "next";
import { RequireRole } from "@/components/layout/require-role";
import { Pending } from "@/features/vendor/pending";

export const metadata: Metadata = { title: "Waiting for approval" };

export default function Page() {
  return (
    <RequireRole role="vendor">
      <Pending />
    </RequireRole>
  );
}
