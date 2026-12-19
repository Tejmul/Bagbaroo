import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/shell";
import { PartnerForm } from "@/features/vendor/partner-form";

export const metadata: Metadata = { title: "Become a partner" };

export default function Page() {
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title="Become a partner"
        note="Do you run trips? Tell us where, and we will send you requests from travellers. We handle the traveller and the payment."
      />
      <PartnerForm />
    </div>
  );
}
