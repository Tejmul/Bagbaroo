import type { Metadata } from "next";
import { VendorTripPage } from "@/features/vendor/trips";

export const metadata: Metadata = { title: "Trip" };

export default async function Page({ params }: PageProps<"/vendor/trips/[id]">) {
  return <VendorTripPage id={(await params).id} />;
}
