import Image from "next/image";
import { LogoMark, PlaneShape } from "@/components/ui/logo";

/*
 * The flight across the opening photograph, in the picture's own units (2880 by 1844). It comes out from behind the
 * near ridge and ends above it, clear of the heading: to the right of it on a wide screen, over it on a tall one,
 * where only the middle of the picture is in view.
 */
const FLIGHTS = [
  { id: "wide", d: "M1700 810C1900 650 2110 530 2390 450", turn: -16, show: "view-tall:hidden" },
  { id: "narrow", d: "M1480 815C1560 660 1660 480 1790 345", turn: -46, show: "view-wide:hidden" },
];
const TIMING = {
  dur: "2.8s",
  begin: "1.5s",
  fill: "freeze",
  calcMode: "spline",
  keyTimes: "0;1",
  keySplines: "0.2 0.7 0.3 1",
} as const;

/** The plane of the logo takes off and leaves its orange line, once. With motion turned down it has already arrived. */
function Flight({ id, d, turn, show }: (typeof FLIGHTS)[number]) {
  const [from, to] = [d.match(/^M(\d+) (\d+)/), d.match(/(\d+) (\d+)$/)];
  const line = { href: `#flight-${id}`, stroke: `url(#flight-${id}-fade)`, strokeWidth: 9 };
  return (
    <g className={show} fill="none" strokeLinecap="round">
      <defs>
        <linearGradient
          id={`flight-${id}-fade`}
          gradientUnits="userSpaceOnUse"
          x1={from?.[1]}
          y1={from?.[2]}
          x2={to?.[1]}
          y2={to?.[2]}
        >
          <stop offset="0" className="[stop-color:var(--color-primary-action)]" stopOpacity="0" />
          <stop offset="0.4" className="[stop-color:var(--color-primary-action)]" />
        </linearGradient>
        <path id={`flight-${id}`} d={d} pathLength={1} />
      </defs>
      <g className="motion-reduce:hidden">
        <use {...line} strokeDasharray="1 1">
          <animate attributeName="stroke-dashoffset" from="1" to="0" {...TIMING} />
        </use>
        <g opacity="0" className="fill-surface">
          <set attributeName="opacity" to="1" begin={TIMING.begin} />
          <animateMotion rotate="auto" {...TIMING}>
            <mpath href={`#flight-${id}`} />
          </animateMotion>
          <PlaneShape size={104} />
        </g>
      </g>
      <g className="hidden motion-reduce:block">
        <use {...line} />
        <g transform={`translate(${to?.[1]} ${to?.[2]}) rotate(${turn})`} className="fill-surface">
          <PlaneShape size={104} />
        </g>
      </g>
    </g>
  );
}

/**
 * The page opens on the logo for a moment, then the cover lifts. Styled in globals.css (.curtain); it never takes a
 * click, and it is not there at all when motion is turned down.
 */
export const Curtain = () => (
  <div aria-hidden className="curtain pointer-events-none fixed inset-0 z-50 grid place-items-center bg-brand-deep">
    <LogoMark className="h-24 md:h-32" />
  </div>
);

/**
 * The opening photograph in two layers, mountains behind and the steppe in front, so that they can move apart
 * (features/welcome/motion.tsx), with the flight between them.
 * The box has the shape of the picture and always covers the section; the layers never leave a gap because the far
 * one only ever moves down behind the near one.
 */
export function Scene() {
  return (
    <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden [container-type:size]">
      <div className="absolute -bottom-[3%] left-1/2 aspect-2880/1844 w-[max(106cqw,166cqh)] origin-bottom -translate-x-1/2 animate-settle bg-brand">
        <div data-parallax="9" className="absolute inset-x-0 top-[2.4%] h-[58.9%]">
          <div data-drift="8" className="absolute inset-0">
            <Image
              src="/images/hero-back.webp"
              alt=""
              fill
              priority
              sizes="(max-width: 48rem) 640px, 106vw"
              className="object-cover"
            />
          </div>
        </div>
        <div data-parallax="-10" className="absolute inset-0">
          <svg data-drift="14" viewBox="0 0 2880 1844" className="absolute inset-0 size-full overflow-visible">
            {FLIGHTS.map((flight) => (
              <Flight key={flight.id} {...flight} />
            ))}
          </svg>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-[73.2%]">
          <div data-drift="22" className="absolute inset-0">
            <Image
              src="/images/hero-front.webp"
              alt=""
              fill
              priority
              sizes="(max-width: 48rem) 640px, 106vw"
              className="object-cover"
            />
          </div>
        </div>
      </div>
      <div className="absolute inset-0 bg-linear-to-t from-brand-deep via-brand-deep/25 to-brand-deep/45" />
    </div>
  );
}
