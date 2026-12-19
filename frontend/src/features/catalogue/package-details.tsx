import type { ReactNode } from "react";
import { Card, CardTitle } from "@/components/ui/card";
import { Photo } from "@/components/ui/photo";
import { RichText } from "@/features/quotation/rich-text";
import { DayPlan } from "./day-plan";
import type { Dto } from "@/lib/api/types";
import { money } from "@/lib/format";

type Package = Pick<
  Dto<"PublicPackageDto">,
  "title" | "summary" | "places" | "imageUrls" | "itinerary" | "inclusions" | "exclusions" | "fromRate"
>;

/** P4, the vendor's view of a package, and the admin's preview. On a laptop the price and its button stay in view. */
export function PackageDetails({ p, action }: { p: Package; action?: ReactNode }) {
  const [first, ...more] = p.imageUrls;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-x-8">
      <div className="grid gap-5">
        <div className="grid gap-3">
          <Photo
            src={first ?? null}
            alt={p.title}
            priority
            width={1200}
            height={600}
            className="aspect-3/2 w-full rounded-card md:aspect-2/1"
          />
          {more.length > 0 && (
            <div className="grid grid-cols-3 gap-3">
              {more.map((src, i) => (
                <Photo
                  key={src}
                  src={src}
                  alt={`${p.title}, photo ${i + 2}`}
                  width={400}
                  height={300}
                  className="aspect-4/3 w-full rounded-control"
                />
              ))}
            </div>
          )}
        </div>
        <div className="grid max-w-[60ch] gap-2">
          <h1 className="display text-h1 text-brand">{p.title}</h1>
          <p className="text-lead">{p.summary}</p>
          <p className="text-muted">{p.places.join(" · ")}</p>
        </div>
      </div>
      <Card className="grid gap-3 lg:sticky lg:top-6 lg:row-span-2">
        <p>
          <span className="block text-small text-muted">from</span>
          <span className="price block text-h1">{money(p.fromRate)}</span>
          <span className="block text-small text-muted">per adult, per night</span>
        </p>
        {action}
        <p className="text-small text-muted">
          The final price depends on your dates, hotel category, meals and group. You see it before you send anything.
        </p>
      </Card>
      <div className="grid gap-4">
        <Card>
          <CardTitle>Day by day</CardTitle>
          <DayPlan doc={p.itinerary} />
        </Card>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardTitle>What is included</CardTitle>
            <RichText doc={p.inclusions} />
          </Card>
          <Card>
            <CardTitle>What is not included</CardTitle>
            <RichText doc={p.exclusions} />
          </Card>
        </div>
      </div>
    </div>
  );
}
