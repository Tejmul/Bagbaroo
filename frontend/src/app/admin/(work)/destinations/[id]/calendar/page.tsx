import type { Metadata } from "next";
import { AvailabilityPage } from "@/features/admin/destinations";

export const metadata: Metadata = { title: "Availability" };

export default async function Page({ params }: PageProps<"/admin/destinations/[id]/calendar">) {
  return <AvailabilityPage id={(await params).id} />;
}
