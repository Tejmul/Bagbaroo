import type { Metadata } from "next";
import { AdminVendorPage } from "@/features/admin/vendors";

export const metadata: Metadata = { title: "Vendor" };

export default async function Page({ params }: PageProps<"/admin/vendors/[id]">) {
  return <AdminVendorPage id={(await params).id} />;
}
