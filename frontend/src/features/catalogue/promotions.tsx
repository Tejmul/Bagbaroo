import Link from "next/link";
import { Photo } from "@/components/ui/photo";
import type { Dto } from "@/lib/api/types";
import { cn } from "@/lib/cn";

/** What the admin is promoting now. A row to swipe when there is more than one; nothing moves by itself. */
export function Promotions({ items }: { items: Dto<"PublicPromotionDto">[] }) {
  if (!items.length) return null;
  return (
    <section
      aria-label="Offers"
      className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 md:mx-0 md:px-0"
    >
      {items.map((p) => (
        <article
          key={p.id}
          className={cn(
            "grid shrink-0 snap-center overflow-hidden rounded-card border border-line bg-surface md:grid-cols-[3fr_2fr]",
            items.length > 1 ? "w-[88%]" : "w-full",
          )}
        >
          <Photo src={p.imageUrl} alt="" width={1200} height={600} className="aspect-2/1 size-full" />
          <div className="grid content-center justify-items-start gap-3 p-5 md:p-10">
            <p className="eyebrow text-accent">Offer</p>
            <h2 className="display max-w-[18ch] text-h2 md:text-h1">{p.title}</h2>
            {p.body && <p className="max-w-[44ch] text-muted">{p.body}</p>}
            {p.packageSlug && (
              <Link
                href={`/packages/${p.packageSlug}`}
                className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4"
              >
                See the package
              </Link>
            )}
          </div>
        </article>
      ))}
    </section>
  );
}
