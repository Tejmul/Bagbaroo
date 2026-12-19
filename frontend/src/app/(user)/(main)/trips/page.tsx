import type { Metadata } from "next";
import { TripList } from "@/features/trips/trip-list";

export const metadata: Metadata = { title: "My trips" };

export default function Page() {
  return <TripList />;
}
