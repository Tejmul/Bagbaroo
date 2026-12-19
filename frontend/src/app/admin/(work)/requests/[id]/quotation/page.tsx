import type { Metadata } from "next";
import { FinalQuotationPage } from "@/features/admin/final-quotation";

export const metadata: Metadata = { title: "Final quotation" };

export default async function Page({ params }: PageProps<"/admin/requests/[id]/quotation">) {
  return <FinalQuotationPage id={(await params).id} />;
}
