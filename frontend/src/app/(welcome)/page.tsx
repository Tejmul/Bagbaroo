import Image from "next/image";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { TilesSkeleton } from "@/components/ui/states";
import { PlaneShape } from "@/components/ui/logo";
import { Destinations } from "@/features/welcome/destinations";
import { Kinds } from "@/features/welcome/kinds";
import { WelcomeMotion } from "@/features/welcome/motion-later";
import { Curtain, Scene } from "@/features/welcome/scene";
import { SiteFooter } from "@/features/welcome/site-footer";
import { SiteHeader } from "@/features/welcome/site-header";
import { publicGet } from "@/lib/api/public";
import type { Dto } from "@/lib/api/types";

const PROMISES = [
  "A plan made for your dates and your group",
  "One price, agreed before you pay",
  "One chat for the whole trip",
];
const STEPS = [
  ["Tell us your trip", "Where, when, how many nights and who is coming. It takes about five minutes."],
  [
    "Get your quotation",
    "We plan the days, work out the cost and send it to you as a PDF. Ask for changes until it is right.",
  ],
  ["Travel, with us on chat", "Your itinerary and everyone who can help are in one chat, for the whole trip."],
];
/* The way the plane takes across the three steps: it climbs, levels, and comes down at the last one. */
const ROUTE = "M0 84C150 84 250 14 420 14S700 60 820 60s230-40 380-40";
const route = "h-14 w-full overflow-visible md:h-24";
const frame = "mx-auto w-full max-w-[1320px] px-5 md:px-10";

/** The page still opens when the backend cannot be reached; it only has no destinations then. */
async function Places() {
  const list = await publicGet<Dto<"PublicDestinationListDto">>("destinations").catch(() => null);
  return <Destinations items={list?.items ?? []} />;
}

/**
 * P1: what a visitor sees first. No offers and no prices: those come after signing in.
 * What moves is marked with data attributes and set in motion by WelcomeMotion; without it the page is complete.
 */
export default function Welcome() {
  return (
    <>
      <Curtain />
      <SiteHeader />
      <WelcomeMotion />
      <main id="main">
        <section className="on-dark relative isolate flex min-h-svh flex-col justify-end overflow-hidden bg-brand-deep text-surface">
          <Scene />
          <div data-leave className={`${frame} pb-10 pt-28 md:pb-14`}>
            <p className="eyebrow animate-rise text-primary-action [animation-delay:1100ms]">
              Holidays in India and abroad
            </p>
            <h1 className="display-caps mt-4 text-[clamp(2.5rem,6.6vw,6rem)] leading-[1.04]">
              {["Tell us the trip.", "We plan the rest."].map((line, i) => (
                <span key={line} className="-my-[0.08em] block overflow-hidden py-[0.08em]">
                  <span
                    className={`block origin-left animate-line ${i ? "[animation-delay:1320ms]" : "[animation-delay:1200ms]"}`}
                  >
                    {line}
                  </span>
                </span>
              ))}
            </h1>
            <p className="mt-6 max-w-[46ch] animate-rise text-lead text-surface/85 [animation-delay:1650ms]">
              Describe where you want to go and who is coming. You get a day-by-day plan and one clear price, and we
              stay with you on chat until you are home.
            </p>
            <div className="mt-8 flex animate-rise flex-wrap items-center gap-x-8 gap-y-2 [animation-delay:1850ms]">
              <ButtonLink kind="primary" href="/plan/1" data-magnetic data-cursor="Plan" className="px-8 max-md:w-full">
                Plan a trip
              </ButtonLink>
              <a
                href="#how-it-works"
                className="inline-flex min-h-11 items-center font-semibold underline decoration-1 underline-offset-4"
              >
                See how it works
              </a>
            </div>
            <div
              aria-hidden
              className="mt-12 flex animate-rise items-center gap-4 [animation-delay:2100ms] max-md:hidden"
            >
              <span className="block h-12 w-px animate-cue bg-surface/70 motion-reduce:animate-none" />
              <span className="eyebrow text-surface/70">Scroll</span>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="on-dark scroll-mt-4 bg-brand-deep text-surface">
          {/* The three promises, moving. Read aloud once: the second copy only fills the band. */}
          <div className="overflow-hidden border-y border-surface/15 py-5 md:py-7">
            <div data-marquee className="flex w-max">
              {[0, 1].map((copy) => (
                <ul key={copy} aria-hidden={copy === 1} className="flex shrink-0">
                  {PROMISES.map((p) => (
                    <li
                      key={p}
                      className="display flex items-center whitespace-nowrap text-h3 italic text-surface/90 md:text-h2"
                    >
                      {p}
                      <span
                        aria-hidden
                        className="mx-8 inline-block size-1.5 rounded-pill bg-primary-action md:mx-12"
                      />
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </div>
          <div className={`${frame} py-20 md:py-28`}>
            <Reveal>
              <p className="eyebrow text-primary-action">How it works</p>
            </Reveal>
            <h2 data-lines className="display-caps mt-4 text-h1 md:text-hero">
              Three steps, then you travel
            </h2>
            <div className="mt-12 md:mt-16">
              <div aria-hidden data-route className="relative">
                <svg viewBox="0 0 1200 96" preserveAspectRatio="none" fill="none" className={route}>
                  <path
                    d={ROUTE}
                    vectorEffect="non-scaling-stroke"
                    className="stroke-surface/25"
                    strokeDasharray="2 7"
                  />
                </svg>
                <svg
                  data-route-line
                  viewBox="0 0 1200 96"
                  preserveAspectRatio="none"
                  fill="none"
                  className={`${route} absolute inset-0`}
                >
                  <path
                    d={ROUTE}
                    vectorEffect="non-scaling-stroke"
                    strokeWidth="2"
                    strokeLinecap="round"
                    className="stroke-primary-action"
                  />
                </svg>
                <svg
                  data-route-plane
                  viewBox="-16 -16 32 32"
                  className="invisible absolute left-0 top-0 size-8 fill-surface md:size-10"
                >
                  <PlaneShape size={28} />
                </svg>
              </div>
              <ol className="grid gap-10 pt-8 md:grid-cols-3 md:gap-x-10">
                {STEPS.map(([title, text], i) => (
                  <Reveal as="li" key={title} delay={i * 140} className="group">
                    <span
                      aria-hidden
                      data-route-step
                      className="display block text-hero leading-none text-primary-action transition-colors duration-700 data-[ahead]:text-surface/25"
                    >
                      0{i + 1}
                    </span>
                    <h3 className="mt-6 text-lead font-semibold">{title}</h3>
                    <p className="mt-2 max-w-[38ch] text-surface/75">{text}</p>
                  </Reveal>
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section
          className={`${frame} grid gap-12 py-20 md:py-32 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center lg:gap-20`}
        >
          <div>
            <Reveal>
              <p className="eyebrow text-accent">How we work</p>
            </Reveal>
            <h2 data-lines className="display mt-5 text-h1 md:text-[3.25rem] md:leading-[1.08]">
              One person plans your whole trip, from the first idea to the drive back to the airport.
            </h2>
            <Reveal delay={150}>
              <p className="mt-6 max-w-[52ch] text-lead text-muted">
                We work with partners on the ground in every place we send you: the hotels, the drivers, the guides. You
                never have to find them or chase them. You talk to us, and we arrange the rest.
              </p>
              <p className="display mt-8 text-h3 italic text-brand">Nothing is booked or paid until you say yes.</p>
            </Reveal>
          </div>
          <div className="grid grid-cols-[3fr_2fr] items-end gap-3 md:gap-5">
            <Reveal kind="uncover" className="overflow-hidden rounded-card">
              <div data-parallax="5" className="scale-[1.14]">
                <Image
                  src="/images/taj-mahal.jpg"
                  alt="The Taj Mahal at sunrise, mirrored in its long pool"
                  width={738}
                  height={1000}
                  sizes="(min-width: 64rem) 30vw, 60vw"
                  className="aspect-3/4 w-full object-cover"
                />
              </div>
            </Reveal>
            <Reveal kind="uncover" delay={250} className="overflow-hidden rounded-card lg:mb-16">
              <div data-parallax="-6" className="scale-[1.16]">
                <Image
                  src="/images/archway.jpg"
                  alt="A carved stone archway that looks out over an old town"
                  width={1334}
                  height={1334}
                  sizes="(min-width: 64rem) 20vw, 40vw"
                  className="aspect-4/5 w-full object-cover"
                />
              </div>
            </Reveal>
          </div>
        </section>

        <Kinds frame={frame} />

        <div className="border-t border-line">
          {/* The places come from the backend; the rest of the page does not wait for them. */}
          <Suspense
            fallback={
              <div className={`${frame} py-20 md:py-32`}>
                <TilesSkeleton />
              </div>
            }
          >
            <Places />
          </Suspense>
        </div>

        <section className="on-dark relative isolate overflow-hidden bg-brand-deep text-surface">
          <div className="absolute inset-0 -z-10 overflow-hidden">
            <div data-parallax="8" className="absolute inset-x-0 -inset-y-[12%]">
              <Image src="/images/dusk.jpg" alt="" fill sizes="100vw" className="object-cover" />
            </div>
            <div aria-hidden className="absolute inset-0 bg-brand-deep/55" />
          </div>
          <div className={`${frame} grid justify-items-center gap-6 py-28 text-center md:py-44`}>
            <h2 data-lines className="display-caps text-[clamp(2.5rem,6.6vw,6rem)] leading-none">
              Where to next?
            </h2>
            <Reveal className="grid justify-items-center gap-6">
              <p className="max-w-[44ch] text-lead text-surface/90">
                It takes about five minutes to tell us. Nothing is booked or paid until you accept a quotation.
              </p>
              <ButtonLink
                kind="light"
                href="/plan/1"
                data-magnetic
                data-cursor="Plan"
                className="relative border-transparent px-8"
              >
                <svg aria-hidden className="draw pointer-events-none absolute inset-0 size-full! overflow-visible">
                  <rect
                    width="100%"
                    height="100%"
                    rx="4"
                    pathLength={1}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  />
                </svg>
                Plan a trip
              </ButtonLink>
            </Reveal>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
