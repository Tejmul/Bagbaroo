import type { Metadata } from "next";
import { QuotationSent } from "@/features/admin/final-quotation";

export const metadata: Metadata = { title: "Quotation sent" };

export default async function Page({ params }: PageProps<"/admin/requests/[id]/sent">) {
  return <QuotationSent id={(await params).id} />;
}
