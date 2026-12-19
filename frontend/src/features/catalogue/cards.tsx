import Link from "next/link";
import { Photo } from "@/components/ui/photo";
import type { Dto } from "@/lib/api/types";
import { money } from "@/lib/format";

const grow = "transition-transform duration-700 ease-out group-hover:scale-[1.04]";

/** A destination is its photograph, with the name on it. */
export function DestinationTile({ d, wide = false }: { d: Dto<"PublicDestinationDto">; wide?: boolean }) {
  return (
    <Link href={`/destinations/${d.slug}`} className="group relative block overflow-hidden rounded-card bg-brand-deep">
      <Photo
        src={d.imageUrl}
        alt=""
        width={wide ? 1200 : 600}
        height={800}
        className={`w-full ${wide ? "aspect-3/4 md:aspect-3/2" : "aspect-3/4"} ${grow}`}
      />
      <span className="absolute inset-x-0 bottom-0 grid gap-1 bg-linear-to-t from-brand-deep/90 via-brand-deep/45 to-transparent p-4 pt-20 text-surface md:p-5 md:pt-24">
        <span className="display text-h3 leading-none md:text-h2">{d.name}</span>
        <span className="eyebrow text-surface/80">{d.country}</span>
      </span>
    </Link>
  );
}

/** A package is its photograph with the words beneath. No box around it. */
export function PackageCard({ p, href }: { p: Dto<"PublicPackageCardDto">; href: string }) {
  return (
    <Link href={href} className="group grid content-start gap-4">
      <span className="block overflow-hidden rounded-card bg-brand-tint">
        <Photo src={p.imageUrl} alt="" width={900} height={600} className={`aspect-3/2 w-full ${grow}`} />
      </span>
      <span className="grid gap-1">
        <span className="display text-h3 decoration-1 underline-offset-4 group-hover:underline">{p.title}</span>
        <span className="text-small text-muted">{p.places.join(" · ")}</span>
        <span className="mt-1 text-small">
          from <span className="price text-body">{money(p.fromRate)}</span> per adult, per night
        </span>
      </span>
    </Link>
  );
}

export const tiles = "grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4";
export const packages = "grid gap-x-5 gap-y-10 md:grid-cols-2 lg:grid-cols-3";
