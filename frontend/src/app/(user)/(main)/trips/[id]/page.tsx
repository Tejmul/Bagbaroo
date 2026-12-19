import type { Metadata } from "next";
import { TripPage } from "@/features/trips/trip-page";

export const metadata: Metadata = { title: "Trip" };

export default async function Page({ params }: PageProps<"/trips/[id]">) {
  return <TripPage id={(await params).id} />;
}
