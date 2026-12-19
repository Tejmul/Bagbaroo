import type { Metadata } from "next";
import { VendorPackage } from "@/features/vendor/catalogue";

export const metadata: Metadata = { title: "Package" };

export default async function Page({ params }: PageProps<"/vendor/packages/[slug]">) {
  return <VendorPackage slug={(await params).slug} />;
}
