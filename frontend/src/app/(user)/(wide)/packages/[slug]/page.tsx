import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/layout/back-link";
import { ButtonLink } from "@/components/ui/button";
import { PlanBar } from "@/features/catalogue/plan-bar";
import { PackageDetails } from "@/features/catalogue/package-details";
import { publicGet } from "@/lib/api/public";
import type { Dto } from "@/lib/api/types";

const load = (slug: string) => publicGet<Dto<"PublicPackageDto">>(`packages/${encodeURIComponent(slug)}`, true);

export async function generateMetadata({ params }: PageProps<"/packages/[slug]">): Promise<Metadata> {
  const p = await load((await params).slug);
  return p ? { title: p.title, description: p.summary } : {};
}

export default async function Page({ params }: PageProps<"/packages/[slug]">) {
  const p = await load((await params).slug);
  if (!p) notFound();
  const plan = `/plan/start?destination=${p.destination.id}&package=${p.id}`;
  return (
    <div className="grid gap-6">
      <BackLink href={`/destinations/${p.destination.slug}`}>{p.destination.name}</BackLink>
      <PackageDetails
        p={p}
        action={
          <ButtonLink kind="primary" wide href={plan} className="max-md:hidden">
            Plan this trip
          </ButtonLink>
        }
      />
      <PlanBar href={plan}>Plan this trip</PlanBar>
    </div>
  );
}
