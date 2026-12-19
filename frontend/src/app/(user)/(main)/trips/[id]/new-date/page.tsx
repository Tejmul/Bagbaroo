import type { Metadata } from "next";
import { NewDate } from "@/features/trips/new-date";

export const metadata: Metadata = { title: "Choose a new date" };

export default async function Page({ params }: PageProps<"/trips/[id]/new-date">) {
  return <NewDate id={(await params).id} />;
}
