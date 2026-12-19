import type { Metadata } from "next";
import { PolicyPage } from "@/features/catalogue/policy-page";

export const metadata: Metadata = { title: "Cancellation policy" };

export default function Page() {
  return <PolicyPage kind="cancellation" title="Cancellation policy" />;
}
