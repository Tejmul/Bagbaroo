import type { Metadata } from "next";
import { PackageEditorPage } from "@/features/admin/packages";

export const metadata: Metadata = { title: "Package" };

export default async function Page({ params }: PageProps<"/admin/packages/[id]">) {
  return <PackageEditorPage id={(await params).id} />;
}
