import type { Metadata } from "next";
import { Account } from "@/features/trips/account";

export const metadata: Metadata = { title: "Account" };

export default function Page() {
  return <Account />;
}
