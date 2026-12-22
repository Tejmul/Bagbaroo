import Image from "next/image";
import { Reveal } from "@/components/ui/reveal";

const KINDS: [file: string, label: string, alt: string, shape: string][] = [
  ["beach", "Beaches", "An empty white beach with a thatched shade under a palm", "aspect-4/3"],
  ["lake", "Mountains", "Snow peaks mirrored in a still lake at dusk", "aspect-3/4"],
  ["old-town", "Old towns", "A weathered wall with a wooden door and red bougainvillea", "aspect-4/3"],
  ["savannah", "Safaris", "A hot-air balloon low over a wide grass plain", "aspect-3/4"],
  ["dunes", "Deserts", "Red sand dunes rolling to the horizon", "aspect-4/3"],
  ["lagoon", "Islands", "A long sandbank and a turquoise lagoon from the air", "aspect-3/4"],
];

/**
 * The kinds of holiday, as a strip of photographs. On a phone it is swiped; with a mouse it travels sideways as the
 * page scrolls (data-strip in features/welcome/motion.tsx). Without the script it is a row that scrolls.
 */
export function Kinds({ frame }: { frame: string }) {
  return (
    <section className="overflow-hidden border-t border-line py-20 md:py-28">
      <div className={frame}>
        <Reveal>
          <p className="eyebrow text-accent">Any kind of holiday</p>
        </Reveal>
        <h2 data-lines className="display mt-5 max-w-[20ch] text-h1 md:text-[3.25rem] md:leading-[1.08]">
          Beaches, mountains, old towns, or all three in one trip.
        </h2>
      </div>
      <ul
        data-strip
        className="mt-10 flex snap-x items-end gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:mt-14 md:gap-5 md:px-10"
      >
        {KINDS.map(([file, label, alt, shape]) => (
          <li key={file} className="group shrink-0 snap-start">
            <div className="overflow-hidden rounded-card bg-brand-tint">
              <Image
                src={`/images/${file}.jpg`}
                alt={alt}
                width={shape === "aspect-4/3" ? 800 : 600}
                height={shape === "aspect-4/3" ? 600 : 800}
                sizes="(min-width: 48rem) 40vw, 80vw"
                className={`h-64 w-auto max-w-none object-cover transition-transform duration-1000 ease-out group-hover:scale-[1.05] md:h-[26rem] ${shape}`}
              />
            </div>
            <p className="display mt-3 text-h3 italic">{label}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
