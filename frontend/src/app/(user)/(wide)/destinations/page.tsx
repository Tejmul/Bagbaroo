import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/shell";
import { ScopeBrowser } from "@/features/catalogue/scope-browser";
import { publicGet } from "@/lib/api/public";
import type { Dto } from "@/lib/api/types";

export const metadata: Metadata = { title: "Destinations" };

export default async function Page({ searchParams }: PageProps<"/destinations">) {
  const { scope } = await searchParams;
  const list = (await publicGet<Dto<"PublicDestinationListDto">>("destinations", true))!;
  return (
    <>
      <PageHeader title="Destinations" note="Choose a place to see what we plan there." />
      <ScopeBrowser destinations={list.items} first={scope === "international" ? "international" : "domestic"} />
    </>
  );
}
