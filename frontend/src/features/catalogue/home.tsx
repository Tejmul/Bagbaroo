"use client";

import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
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
      <section className="on-dark relative isolate -mx-4 -mt-6 overflow-hidden bg-brand-deep text-surface md:mx-0 md:mt-0 md:rounded-card">
        <Image
          src="/images/valley.jpg"
          alt=""
          fill
          priority
          sizes="(min-width: 75rem) 1168px, 100vw"
          className="-z-10 -scale-x-100 animate-settle object-cover object-[62%_50%] md:object-center"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-linear-to-r from-brand-deep/90 via-brand-deep/60 to-brand-deep/10"
        />
        <div className="grid justify-items-start gap-4 px-5 pb-10 pt-12 md:px-12 md:py-20">
          <p className="eyebrow animate-rise text-primary-action">Your next holiday</p>
          <h1 className="display animate-rise text-h1 [animation-delay:120ms] md:text-hero">
            {first ? `Where to next, ${first}?` : "Where to next?"}
          </h1>
          <p className="max-w-[40ch] animate-rise text-lead text-surface/85 [animation-delay:240ms]">
            Tell us where and when. We plan the days and send you one clear price.
          </p>
          <ButtonLink
            kind="primary"
            href="/plan/1"
            className="mt-2 animate-rise px-8 [animation-delay:360ms] max-md:hidden"
          >
            Plan a trip
          </ButtonLink>
        </div>
      </section>
      <div className="mt-6 grid gap-12 md:mt-8 md:gap-16">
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
              <Reveal>
                <Promotions items={h.promotions} />
              </Reveal>
              <Reveal as="section" className="grid gap-5">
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
              </Reveal>
              {h.featuredPackages.length > 0 && (
                <section className="grid gap-5">
                  <h2 className="display text-h2">Packages</h2>
                  <div className={packages}>
                    {h.featuredPackages.map((p, i) => (
                      <Reveal key={p.id} delay={(i % 3) * 110} className="grid">
                        <PackageCard p={p} href={`/packages/${p.slug}`} />
                      </Reveal>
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
