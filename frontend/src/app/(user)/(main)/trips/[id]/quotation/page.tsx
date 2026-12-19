import type { Metadata } from "next";
import { QuotationPage } from "@/features/trips/quotation-page";

export const metadata: Metadata = { title: "Quotation" };

export default async function Page({ params }: PageProps<"/trips/[id]/quotation">) {
  return <QuotationPage id={(await params).id} />;
}
