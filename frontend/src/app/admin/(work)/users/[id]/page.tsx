import type { Metadata } from "next";
import { AdminUserPage } from "@/features/admin/users";

export const metadata: Metadata = { title: "User" };

export default async function Page({ params }: PageProps<"/admin/users/[id]">) {
  return <AdminUserPage id={(await params).id} />;
}
