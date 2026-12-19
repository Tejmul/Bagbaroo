import type { Metadata } from "next";
import { AdminRequestPage } from "@/features/admin/request/request-page";

export const metadata: Metadata = { title: "Request" };

export default async function Page({ params }: PageProps<"/admin/requests/[id]">) {
  return <AdminRequestPage id={(await params).id} />;
}
