"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Photo } from "@/components/ui/photo";
import { Reveal } from "@/components/ui/reveal";
import { DestinationTile } from "@/features/catalogue/cards";
import type { Dto } from "@/lib/api/types";
import { cn } from "@/lib/cn";

/**
 * Where we go. With a mouse on a laptop: a list of large names, and the photograph of the place under the pointer
 * travels with it. Everywhere else: the same places as photograph tiles. The offers themselves come after signing in.
 */
export function Destinations({ items }: { items: Dto<"PublicDestinationDto">[] }) {
  const shown = items.slice(0, 8);
  const [active, setActive] = useState(0);
  const area = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = area.current;
    const card = picture.current;
    const mouse = "(hover: hover) and (pointer: fine) and (min-width: 64rem)";
    if (!list || !card || !matchMedia(mouse).matches) return;
    let undo = () => {};
    let gone = false;
    // Only a laptop with a mouse needs the motion library here, so only that fetches it.
    void import("gsap").then(({ default: gsap }) => {
      if (gone) return;
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      // The photograph keeps to the column left free beside the names, so it never covers a word.
      const column = () => list.clientWidth - card.offsetWidth * 0.65;
      const park = () => ({ x: column(), y: list.clientHeight / 2 });
      gsap.set(card, { xPercent: -50, yPercent: -50, ...park() });
      const glide = { duration: still ? 0 : 0.7, ease: "power3.out" };
      const x = gsap.quickTo(card, "x", glide);
      const y = gsap.quickTo(card, "y", glide);
      const lean = gsap.quickTo(card, "rotation", { duration: 0.9, ease: "power3.out" });
      let last = 0;
      const follow = (e: PointerEvent) => {
        const box = list.getBoundingClientRect();
        x(column() + ((e.clientX - box.left) / box.width - 0.5) * 90);
        y(e.clientY - box.top);
        if (!still) lean(gsap.utils.clamp(-6, 6, (e.clientX - last) * 0.35));
        last = e.clientX;
      };
      const rest = () => {
        const at = park();
        x(at.x);
        y(at.y);
        lean(0);
      };
      list.addEventListener("pointermove", follow, { passive: true });
      list.addEventListener("pointerleave", rest);
      undo = () => {
        list.removeEventListener("pointermove", follow);
        list.removeEventListener("pointerleave", rest);
      };
    });
    return () => {
      gone = true;
      undo();
    };
  }, [shown.length]);

  return (
    <section className="mx-auto max-w-[1320px] px-5 py-20 md:px-10 md:py-32">
      <Reveal>
        <p className="eyebrow text-accent">Destinations</p>
      </Reveal>
      {/* This part arrives after the rest of the page, so its heading rises as one piece: the line-by-line script may
          already have run, and must not touch what React has not yet taken over. */}
      <Reveal delay={120}>
        <h2 className="display mt-4 text-h1 md:text-[3.25rem] md:leading-[1.06]">Where would you like to go?</h2>
      </Reveal>
      {shown.length === 0 && (
        <p className="mt-10 text-muted">Nothing here yet. Tell us where you want to go and we will plan it.</p>
      )}

      <div ref={area} className="relative mt-14 hidden lg:pointer-fine:block">
        <ul className="border-t border-line">
          {shown.map((d, i) => (
            <li key={d.id} className="border-b border-line">
              <Link
                href={`/destinations/${d.slug}`}
                data-cursor="View"
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                className={cn(
                  "flex items-baseline justify-between gap-8 py-7 pr-[26rem] transition-[padding,color] duration-500 ease-out",
                  i === active ? "pl-6 text-ink" : "pl-0 text-ink/35",
                )}
              >
                <span className="display text-hero leading-none">{d.name}</span>
                <span className="eyebrow shrink-0">{d.country}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div
          ref={picture}
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 aspect-3/4 w-80 overflow-hidden rounded-card bg-brand-deep shadow-float will-change-transform"
        >
          {shown.map((d, i) => (
            <Photo
              key={d.id}
              src={d.imageUrl}
              alt=""
              width={640}
              height={853}
              className={cn(
                "absolute inset-0 size-full transition-[opacity,scale] duration-700 ease-out",
                i === active ? "scale-100 opacity-100" : "scale-110 opacity-0",
              )}
            />
          ))}
        </div>
      </div>

      {shown.length > 0 && (
        <ul
          className={cn(
            "mt-10 grid grid-cols-2 gap-3 md:mt-14 md:gap-5 lg:pointer-fine:hidden",
            shown.length <= 2 ? "" : shown.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4",
          )}
        >
          {shown.map((d, i) => (
            <Reveal as="li" key={d.id} delay={(i % 4) * 90}>
              <DestinationTile d={d} wide={shown.length <= 2} />
            </Reveal>
          ))}
        </ul>
      )}
    </section>
  );
}
