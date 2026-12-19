import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/layout/back-link";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { Photo } from "@/components/ui/photo";
import { PackageCard, packages } from "@/features/catalogue/cards";
import { PlanBar } from "@/features/catalogue/plan-bar";
import { publicGet } from "@/lib/api/public";
import type { Dto } from "@/lib/api/types";

const load = (slug: string) => publicGet<Dto<"DestinationPageDto">>(`destinations/${encodeURIComponent(slug)}`, true);

export async function generateMetadata({ params }: PageProps<"/destinations/[slug]">): Promise<Metadata> {
  const page = await load((await params).slug);
  return page
    ? { title: `${page.destination.name}, ${page.destination.country}`, description: page.destination.summary }
    : {};
}

export default async function Page({ params }: PageProps<"/destinations/[slug]">) {
  const page = await load((await params).slug);
  if (!page) notFound();
  const d = page.destination;
  return (
    <div className="grid gap-6">
      <BackLink href={`/destinations?scope=${d.scope}`}>All destinations</BackLink>
      <div className="grid gap-6 md:grid-cols-[3fr_2fr] md:items-center md:gap-10">
        <Photo
          src={d.imageUrl}
          alt={`${d.name}, ${d.country}`}
          priority
          width={1200}
          height={800}
          className="aspect-3/2 w-full rounded-card"
        />
        <div className="grid justify-items-start gap-2">
          <h1 className="display text-h1 text-brand md:text-hero">{d.name}</h1>
          <p className="text-muted">{d.country}</p>
          <p className="max-w-[60ch] text-lead">{d.summary}</p>
          <ButtonLink kind="primary" href={`/plan/start?destination=${d.id}`} className="mt-4 px-8 max-md:hidden">
            Plan a trip here
          </ButtonLink>
        </div>
      </div>
      <section className="grid gap-4">
        <h2 className="display text-h2">Packages in {d.name}</h2>
        {page.packages.length ? (
          <div className={packages}>
            {page.packages.map((p) => (
              <PackageCard key={p.id} p={p} href={`/packages/${p.slug}`} />
            ))}
          </div>
        ) : (
          <EmptyState>
            We have no ready-made package for {d.name} yet. Tell us what you have in mind and we will plan it for you.
          </EmptyState>
        )}
      </section>
      <PlanBar href={`/plan/start?destination=${d.id}`}>Plan a trip here</PlanBar>
    </div>
  );
}
