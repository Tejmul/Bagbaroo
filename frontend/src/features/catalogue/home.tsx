"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { PageHeader } from "@/components/layout/shell";
import { ButtonLink } from "@/components/ui/button";
import { CardsSkeleton, Loaded, Skeleton, TilesSkeleton } from "@/components/ui/states";
import { ContinueTrip } from "@/features/trips/continue-trip";
import { api, take } from "@/lib/api/client";
import { useSession } from "@/lib/auth/session";
import { PackageCard, packages } from "./cards";
import { PlanBar } from "./plan-bar";
import { Promotions } from "./promotions";
import { ScopeBrowser } from "./scope-browser";

/** U0: the first page after signing in. Everything the admin has published is here, and only here. */
export function Home() {
  const first = useSession().profile?.displayName.trim().split(/\s+/)[0];
  const home = useQuery({ queryKey: ["public", "home"], queryFn: () => take(api.GET("/api/v1/public/home")) });
  return (
    <>
      <PageHeader title={first ? `Where to next, ${first}?` : "Where to next?"}>
        <ButtonLink kind="primary" href="/plan/1" className="max-md:hidden">
          Plan a trip
        </ButtonLink>
      </PageHeader>
      <div className="grid gap-12 md:gap-16">
        <ContinueTrip />
        <Loaded
          query={home}
          skeleton={
            <div className="grid gap-12 md:gap-16">
              <Skeleton className="aspect-2/1 h-auto md:aspect-3/1" />
              <TilesSkeleton />
              <CardsSkeleton />
            </div>
          }
        >
          {(h) => (
            <>
              <Promotions items={h.promotions} />
              <section className="grid gap-5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-6">
                  <h2 className="display text-h2">Destinations</h2>
                  <Link
                    href="/destinations"
                    className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4"
                  >
                    See all destinations
                  </Link>
                </div>
                <ScopeBrowser destinations={h.destinations} />
              </section>
              {h.featuredPackages.length > 0 && (
                <section className="grid gap-5">
                  <h2 className="display text-h2">Packages</h2>
                  <div className={packages}>
                    {h.featuredPackages.map((p) => (
                      <PackageCard key={p.id} p={p} href={`/packages/${p.slug}`} />
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </Loaded>
        <PlanBar href="/plan/1">Plan a trip</PlanBar>
      </div>
    </>
  );
}
