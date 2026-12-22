"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useRef } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

const MOVING = "(prefers-reduced-motion: no-preference)";
const MOUSE = "(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)";
const all = (selector: string) => gsap.utils.toArray<HTMLElement>(selector);

/**
 * Everything on the welcome page that moves (DESIGN.md section 4). The page itself only marks what should move:
 *
 *   data-lines            a heading that rises line by line when it is scrolled to
 *   data-parallax="8"     travels that many percent against the scroll
 *   data-leave            fades as the opening photograph scrolls away
 *   data-route            the flight path: its line draws and its plane flies while that part passes, and each
 *                         data-route-step lights as the plane reaches it
 *   data-strip            a row of photographs that travels sideways with the scroll (mouse only)
 *   data-marquee          a band that runs sideways and follows the scroll
 *   data-drift="14"       leans that many pixels away from the pointer
 *   data-magnetic         pulls towards the pointer
 *   data-cursor="View"    the ring that follows the pointer opens here, with that word
 *
 * Nothing here runs with the reduced-motion setting on, and the pointer effects need a real pointer.
 */
export function WelcomeMotion() {
  const ring = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLSpanElement>(null);

  useGSAP(() => {
    const media = gsap.matchMedia();

    media.add(MOVING, () => {
      for (const el of all("[data-lines]")) {
        SplitText.create(el, {
          type: "lines",
          mask: "lines",
          linesClass: "line",
          autoSplit: true,
          onSplit: (split) => {
            el.setAttribute("data-lines-ready", "");
            return gsap.from(split.lines, {
              yPercent: 110,
              rotate: 4,
              transformOrigin: "0% 50%",
              duration: 1.25,
              stagger: 0.12,
              ease: "power3.out",
              scrollTrigger: { trigger: el, start: "top 88%", once: true },
            });
          },
        });
      }

      for (const el of all("[data-parallax]")) {
        const by = Number(el.dataset.parallax);
        gsap.fromTo(
          el,
          { yPercent: -by },
          {
            yPercent: by,
            ease: "none",
            scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: true },
          },
        );
      }

      for (const el of all("[data-leave]"))
        gsap.to(el, {
          autoAlpha: 0,
          y: -48,
          ease: "none",
          scrollTrigger: { trigger: el.closest("section"), start: "top top", end: "65% top", scrub: true },
        });

      for (const route of all("[data-route]")) {
        const drawn = route.querySelector<SVGElement>("[data-route-line]");
        const line = drawn?.querySelector("path");
        const plane = route.querySelector<SVGElement>("[data-route-plane]");
        if (!drawn || !line || !plane) continue;
        const steps = all("[data-route-step]");
        const length = line.getTotalLength();
        // Where a point of the stretched drawing is on the page, measured from the corner of the route.
        const spot = (at: number) => {
          const box = route.getBoundingClientRect();
          const on = line.getPointAtLength(at).matrixTransform(line.getScreenCTM() ?? undefined);
          return { x: on.x - box.left, y: on.y - box.top, right: box.width - (on.x - box.left) };
        };
        const flown = { part: 0 };
        const place = () => {
          const here = spot(length * flown.part);
          const next = spot(Math.min(length, length * flown.part + 4));
          const turn =
            flown.part > 0.995 ? {} : { rotation: (Math.atan2(next.y - here.y, next.x - here.x) * 180) / Math.PI };
          gsap.set(plane, { x: here.x, y: here.y, xPercent: -50, yPercent: -50, autoAlpha: 1, ...turn });
          // The path only ever goes right, so what is behind the plane is what is left of it.
          gsap.set(drawn, { clipPath: `inset(-24px ${here.right}px -24px -24px)` });
          steps.forEach((step, i) => step.toggleAttribute("data-ahead", flown.part < (i + 0.35) / steps.length));
        };
        place();
        gsap.to(flown, {
          part: 1,
          ease: "none",
          onUpdate: place,
          scrollTrigger: { trigger: route, start: "top 82%", end: "top 22%", scrub: 0.8, onRefresh: place },
        });
      }

      for (const track of all("[data-marquee]")) {
        const run = gsap.to(track, { xPercent: -50, ease: "none", duration: 38, repeat: -1 });
        const settle = gsap.quickTo(run, "timeScale", { duration: 0.8, ease: "power2.out" });
        ScrollTrigger.create({
          trigger: track,
          start: "top bottom",
          end: "bottom top",
          onUpdate: (self) => {
            // Faster with the scroll, and backwards when the page goes back up.
            run.timeScale(self.direction * (1 + Math.min(Math.abs(self.getVelocity()) / 400, 4)));
            settle(self.direction);
          },
        });
      }

      const refresh = () => ScrollTrigger.refresh();
      addEventListener("load", refresh);
      return () => removeEventListener("load", refresh);
    });

    media.add(MOUSE, () => {
      const off: (() => void)[] = [];
      const on = <K extends keyof HTMLElementEventMap>(
        target: HTMLElement | Window,
        type: K,
        run: (e: HTMLElementEventMap[K]) => void,
      ) => {
        target.addEventListener(type, run as EventListener, { passive: true });
        off.push(() => target.removeEventListener(type, run as EventListener));
      };

      for (const el of all("[data-drift]")) {
        const by = Number(el.dataset.drift);
        const x = gsap.quickTo(el, "x", { duration: 1.4, ease: "power3.out" });
        const y = gsap.quickTo(el, "y", { duration: 1.4, ease: "power3.out" });
        on(window, "pointermove", (e) => {
          x((0.5 - e.clientX / innerWidth) * 2 * by);
          y((0.5 - e.clientY / innerHeight) * 2 * by);
        });
      }

      for (const strip of all("[data-strip]")) {
        gsap.set(strip, { overflowX: "visible" });
        gsap.to(strip, {
          x: () => -(strip.scrollWidth - strip.clientWidth),
          ease: "none",
          scrollTrigger: { trigger: strip, start: "top 90%", end: "bottom 20%", scrub: 0.6, invalidateOnRefresh: true },
        });
      }

      for (const el of all("[data-magnetic]")) {
        const x = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3.out" });
        const y = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3.out" });
        on(el, "pointermove", (e) => {
          const box = el.getBoundingClientRect();
          x((e.clientX - box.left - box.width / 2) * 0.3);
          y((e.clientY - box.top - box.height / 2) * 0.4);
        });
        on(el, "pointerleave", () => {
          x(0);
          y(0);
        });
      }

      const dot = ring.current;
      const label = word.current;
      if (dot && label) {
        gsap.set(dot, { xPercent: -50, yPercent: -50, autoAlpha: 0 });
        const x = gsap.quickTo(dot, "x", { duration: 0.35, ease: "power3.out" });
        const y = gsap.quickTo(dot, "y", { duration: 0.35, ease: "power3.out" });
        let shown = false;
        const at = { x: -1, y: -1 };
        // What is under the pointer changes when the pointer moves, and also when the page moves under it.
        const look = () => {
          const under = at.x < 0 ? null : document.elementFromPoint(at.x, at.y);
          const says = under?.closest<HTMLElement>("[data-cursor]")?.dataset.cursor ?? "";
          if (says === (dot.dataset.says ?? "")) return;
          dot.dataset.says = says;
          dot.toggleAttribute("data-open", !!says);
          if (says) label.textContent = says;
          gsap.to(dot, { width: says ? 84 : 14, height: says ? 84 : 14, duration: 0.45, ease: "power3.out" });
          gsap.to(label, { autoAlpha: says ? 1 : 0, duration: 0.25 });
        };
        on(window, "pointermove", (e) => {
          at.x = e.clientX;
          at.y = e.clientY;
          x(e.clientX);
          y(e.clientY);
          if (!shown) gsap.to(dot, { autoAlpha: 1, duration: 0.3 });
          shown = true;
          look();
        });
        on(window, "scroll", look);
        on(document.documentElement, "pointerleave", () => {
          gsap.to(dot, { autoAlpha: 0, duration: 0.3 });
          shown = false;
        });
      }
      return () => off.forEach((f) => f());
    });
  });

  return (
    <div
      ref={ring}
      aria-hidden
      className="pointer-events-none invisible fixed left-0 top-0 z-50 grid size-3.5 place-items-center rounded-pill border border-primary-action bg-primary-action/0 transition-colors duration-300 data-[open]:bg-primary-action"
    >
      <span ref={word} className="eyebrow invisible text-ink" />
    </div>
  );
}
