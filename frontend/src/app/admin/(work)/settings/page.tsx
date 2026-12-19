import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsPage } from "@/features/admin/settings";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return (
    <Suspense>
      <SettingsPage />
    </Suspense>
  );
}
