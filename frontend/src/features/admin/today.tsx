"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/layout/shell";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, Loaded, Skeleton } from "@/components/ui/states";
import type { Dto } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { ago, date, longDate, plural } from "@/lib/format";
import { useNow } from "@/lib/use-now";
import { useToday } from "./data";

type Item = Dto<"TodayItemDto">;
type Filter = keyof Dto<"TodayCountsDto">;
const KINDS: Record<Filter, Item["kind"][]> = {
  toFinalise: ["finalise", "changes"],
  expiring: ["expiring", "expired"],
  toConfirm: ["payment"],
  alerts: ["alert"],
};
const FILTERS: [Filter, string][] = [
  ["toFinalise", "to finalise"],
  ["expiring", "expiring"],
  ["toConfirm", "to confirm"],
  ["alerts", "alerts"],
];

const request = (i: Item, tab?: string) => `/admin/requests/${i.requestId}${tab ? `?tab=${tab}` : ""}`;
/** Each item says what to press. */
const ACTIONS: Record<Item["kind"], (i: Item) => [string, string][]> = {
  release: (i) => [["Review request", request(i)]],
  finalise: (i) => [["Finalise", request(i, "vendors")]],
  changes: (i) => [["Make changes", request(i, "final")]],
  no_quotes: (i) => [["Find vendors", request(i, "vendors")]],
  expiring: (i) => [["Open", request(i, "final")]],
  expired: (i) => [["Send again", request(i, "final")]],
  payment: (i) => [["Mark payment received", `/admin/bookings/${i.bookingId}`]],
  alert: (i) => [
    ["Open chat", `/admin/messages/${i.chatId}`],
    ["All alerts", "/admin/messages?tab=alerts"],
  ],
};

/** A2: a to-do list, not a chart wall. The four numbers filter the list under them. */
export function Today() {
  const now = useNow();
  const [filter, setFilter] = useState<Filter | null>(null);
  return (
    <>
      <PageHeader title={now ? `Today, ${longDate(new Date(now))}` : "Today"} />
      <Loaded
        query={useToday()}
        skeleton={
          <>
            <Skeleton className="h-24" />
            <Skeleton className="h-64" />
          </>
        }
      >
        {({ counts, queue, waitingOnOthers }) => {
          const shown = filter ? queue.filter((q) => KINDS[filter].includes(q.kind)) : queue;
          return (
            <div className="grid gap-6">
              <div
                role="group"
                aria-label="Show only"
                className="grid grid-cols-2 overflow-hidden rounded-card border border-line bg-surface md:grid-cols-4"
              >
                {FILTERS.map(([key, words]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={filter === key}
                    onClick={() => setFilter(filter === key ? null : key)}
                    className={cn(
                      "grid gap-0.5 border-line px-5 py-4 text-left -outline-offset-2 odd:border-r max-md:[&:nth-child(-n+2)]:border-b md:border-r md:last:border-r-0",
                      filter === key ? "bg-brand-tint" : "hover:bg-page",
                    )}
                  >
                    <span className="price text-h2">{counts[key]}</span>
                    <span className={cn("text-small", filter === key ? "font-semibold text-brand" : "text-muted")}>
                      {words}
                    </span>
                  </button>
                ))}
              </div>
              <section className="grid gap-3">
                <h2 className="text-lead font-semibold">Your move</h2>
                {shown.length ? (
                  <ul className="divide-y divide-line rounded-card border border-line bg-surface">
                    {shown.map((i, n) => (
                      <li
                        key={`${i.kind}-${i.requestId ?? i.bookingId ?? i.chatId}-${i.since}`}
                        className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4"
                      >
                        <div className="min-w-0">
                          <p>
                            <span className="font-mono text-small">{i.reference}</span>
                            {i.destination && <span className="ml-3 font-semibold">{i.destination}</span>}
                            {i.departAt && <span> · {date(i.departAt, i.timezone ?? undefined)}</span>}
                            {i.people !== null && <span> · {plural(i.people, "person", "people")}</span>}
                          </p>
                          <p className="text-small text-muted">
                            {i.detail} · {ago(i.since)}
                          </p>
                        </div>
                        <div className="flex gap-2 max-md:w-full max-md:flex-col">
                          {ACTIONS[i.kind](i).map(([label, href], b) => (
                            <ButtonLink
                              key={label}
                              kind={n === 0 && b === 0 ? "primary" : "secondary"}
                              href={href}
                              aria-label={`${label}: ${i.reference}`}
                            >
                              {label}
                            </ButtonLink>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState>{filter ? "Nothing in this group." : "Nothing needs you right now."}</EmptyState>
                )}
              </section>
              <Link
                href="/admin/requests"
                className="flex min-h-11 items-center justify-between rounded-card border border-line bg-surface px-5 py-3 hover:border-brand"
              >
                <span>
                  Waiting on others <span className="tabular ml-2 text-muted">{waitingOnOthers}</span>
                </span>
                <span className="font-semibold text-brand">Show all requests</span>
              </Link>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
