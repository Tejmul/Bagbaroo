import type { Metadata } from "next";
import { PolicyPage } from "@/features/catalogue/policy-page";

export const metadata: Metadata = { title: "Terms and conditions" };

export default function Page() {
  return <PolicyPage kind="terms" title="Terms and conditions" />;
}
