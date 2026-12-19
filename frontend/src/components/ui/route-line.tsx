import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface Route {
  stops: string[];
  /** Index of the stop the trip is at. Equal to the number of stops when the journey is over. */
  at: number;
  /** This person has to act at the current stop. Brass means exactly that; otherwise they are waiting. */
  yourMove?: boolean;
  /** One sentence about what is happening now, where no banner says it already. */
  note?: ReactNode;
  /** The trip was closed at this stop. */
  stopped?: boolean;
}

/** Every trip's progress, as a line with stops, like a route on a map. The same for all three roles. */
export function RouteLine({ stops, at, yourMove = false, note, stopped = false }: Route) {
  return (
    <div>
      <ol className="flex flex-col md:flex-row" aria-label="Progress of this trip">
        {stops.map((stop, i) => {
          const past = i < at;
          const here = i === at;
          const state = past ? "done" : here ? (stopped ? "closed here" : "current") : "still to come";
          return (
            <li
              key={stop}
              aria-current={here ? "step" : undefined}
              className={cn(
                "relative flex min-h-10 gap-3 md:min-h-0 md:flex-1 md:flex-col md:items-center md:gap-2 md:text-center",
                i === stops.length - 1 && "min-h-0",
              )}
            >
              {i > 0 && (
                <span
                  aria-hidden
                  className={cn(
                    "absolute max-md:bottom-full max-md:left-[11px] max-md:h-[calc(100%-1.5rem)] max-md:w-0.5 md:right-1/2 md:top-[11px] md:h-0.5 md:w-full",
                    i === stops.length - 1 && "max-md:h-4",
                    i <= at ? "bg-brand" : "bg-line",
                  )}
                />
              )}
              <span
                aria-hidden
                className={cn(
                  "relative z-1 grid size-6 shrink-0 place-items-center rounded-pill border-2 transition-colors duration-200",
                  past && "border-brand bg-brand text-surface",
                  here &&
                    !stopped &&
                    (yourMove
                      ? "border-primary-action-edge bg-primary-action ring-4 ring-primary-action-tint"
                      : "border-brand bg-surface ring-4 ring-brand-tint"),
                  here && stopped && "border-waiting bg-waiting-tint",
                  !past && !here && "border-line bg-surface",
                )}
              >
                {past && <Check className="size-3.5" strokeWidth={3} />}
                {here && !stopped && !yourMove && <span className="size-2.5 rounded-pill bg-brand" />}
              </span>
              <span
                className={cn(
                  "text-small leading-6 md:px-1 md:leading-tight",
                  here ? "font-semibold text-ink" : "text-muted",
                )}
              >
                <span className="sr-only">
                  Step {i + 1} of {stops.length}, {state}:{" "}
                </span>
                {stop}
              </span>
            </li>
          );
        })}
      </ol>
      {note && <p className="mt-4 text-body text-muted">{note}</p>}
    </div>
  );
}
