import type { Metadata } from "next";
import { QuotationAccepted } from "@/features/trips/milestones";

export const metadata: Metadata = { title: "Quotation accepted" };

export default async function Page({ params }: PageProps<"/trips/[id]/accepted">) {
  return <QuotationAccepted id={(await params).id} />;
}
