import type { Metadata } from "next";
import { RequestSent } from "@/features/trips/milestones";

export const metadata: Metadata = { title: "Request sent" };

export default async function Page({ params }: PageProps<"/trips/[id]/sent">) {
  return <RequestSent id={(await params).id} />;
}
