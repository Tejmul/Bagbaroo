import type { Metadata } from "next";
import { VendorRequestPage } from "@/features/vendor/request-page";

export const metadata: Metadata = { title: "Request" };

export default async function Page({ params }: PageProps<"/vendor/requests/[id]">) {
  return <VendorRequestPage id={(await params).id} />;
}
