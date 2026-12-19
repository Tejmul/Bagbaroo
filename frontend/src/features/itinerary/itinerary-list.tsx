import type { ReactNode } from "react";
import type { Dto } from "@/lib/api/types";
import { date, isoDay, time, weekday } from "@/lib/format";

export type ItineraryItem = Dto<"ItineraryItemDto">;
export const KINDS: Record<ItineraryItem["kind"], string> = {
  transfer: "Transfer",
  stay: "Stay",
  activity: "Activity",
  meal: "Meal",
  other: "Other",
};

/** The plan, day by day, in the time of the place. */
export function ItineraryList({
  items,
  timezone,
  actions,
}: {
  items: ItineraryItem[];
  timezone: string;
  actions?: (item: ItineraryItem) => ReactNode;
}) {
  const days = Map.groupBy(
    [...items].sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    (i) => isoDay(i.startsAt, timezone),
  );
  return (
    <ol className="grid gap-5">
      {[...days].map(([key, list]) => (
        <li key={key}>
          <h3 className="mb-2 font-semibold">
            {weekday(list[0].startsAt, timezone, "long")}, {date(list[0].startsAt, timezone)}
          </h3>
          <ol className="grid gap-3 border-l-2 border-brand pl-4">
            {list.map((i) => (
              <li key={i.id} className="grid gap-x-4 gap-y-0.5 md:grid-cols-[7rem_minmax(0,1fr)_auto]">
                <p className="font-mono text-small leading-6">
                  {time(i.startsAt, timezone)}
                  {i.endsAt && ` to ${time(i.endsAt, timezone)}`}
                </p>
                <div className="min-w-0 break-words">
                  <p>
                    <span className="font-semibold">{i.title}</span>{" "}
                    <span className="text-small text-muted">{KINDS[i.kind]}</span>
                  </p>
                  {i.details && <p className="whitespace-pre-line text-small text-muted">{i.details}</p>}
                </div>
                {actions?.(i)}
              </li>
            ))}
          </ol>
        </li>
      ))}
    </ol>
  );
}

/** The next thing that happens, or the last one when the plan is over. */
export const nextItem = (items: ItineraryItem[], now = Date.now()) => {
  const sorted = [...items].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return sorted.find((i) => new Date(i.endsAt ?? i.startsAt).getTime() > now) ?? null;
};
