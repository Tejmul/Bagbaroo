"use client";

import { PageHeader } from "@/components/layout/shell";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, Loaded, RowsSkeleton } from "@/components/ui/states";
import { StatusChip } from "@/components/ui/status-chip";
import { Tabs, useTab } from "@/components/ui/tabs";
import { requestStatus, type VendorRequest } from "@/features/trips/status";
import { dateRange, people, plural } from "@/lib/format";
import { useRequests } from "./data";

const TABS = [
  {
    key: "new",
    label: "New",
    empty: "No new requests. We will notify you when a traveller asks for one of your destinations.",
  },
  { key: "sent", label: "Sent", empty: "You have not sent a quotation that is still waiting for a decision." },
  { key: "won", label: "Won", empty: "Trips you win appear here." },
  { key: "closed", label: "Closed", empty: "Nothing closed yet." },
] as const;

const tabOf = (r: VendorRequest) => {
  const { chip } = requestStatus(r);
  return chip === "Your move" ? "new" : chip === "Waiting" ? "sent" : chip === "Confirmed" ? "won" : "closed";
};

/** V5 */
export function RequestList() {
  const tab = useTab(TABS);
  const requests = useRequests();
  const items = requests.data?.items ?? [];
  return (
    <>
      <PageHeader title="Requests" />
      <div className="grid gap-5">
        <Tabs
          label="Requests"
          current={tab}
          tabs={TABS.map((t) => ({
            key: t.key,
            label: t.label,
            count: requests.data && items.filter((r) => tabOf(r) === t.key).length,
          }))}
        />
        <Loaded query={requests} skeleton={<RowsSkeleton />}>
          {() => {
            const shown = items.filter((r) => tabOf(r) === tab);
            if (tab === "new") shown.sort((a, b) => a.respondBy.localeCompare(b.respondBy));
            if (!shown.length) return <EmptyState>{TABS.find((t) => t.key === tab)!.empty}</EmptyState>;
            return (
              <ul className="grid gap-3">
                {shown.map((r, i) => (
                  <li
                    key={r.id}
                    className="grid items-center gap-x-6 gap-y-3 rounded-card border border-line bg-surface p-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_auto_auto]"
                  >
                    <div>
                      <h2 className="display text-h3 text-brand">{r.destination.name}</h2>
                      <p className="text-small text-muted">
                        {r.planType === "basic" ? "Basic plan" : "Make it your own"} ·{" "}
                        <span className="font-mono">{r.reference}</span>
                      </p>
                    </div>
                    <div className="text-small">
                      <p>
                        {dateRange(r.departAt, r.nights, r.destination.timezone)} · {plural(r.nights, "night")}
                      </p>
                      <p className="text-muted">
                        {people(r)} · {r.starRating}-star
                      </p>
                    </div>
                    <StatusChip {...requestStatus(r)} className="justify-self-start" />
                    <ButtonLink
                      kind={tab === "new" && i === 0 ? "primary" : "secondary"}
                      href={r.bookingId ? `/vendor/trips/${r.bookingId}` : `/vendor/requests/${r.id}`}
                      className="max-md:w-full"
                      aria-label={`${tab === "new" ? "Write quotation" : "Open"}: ${r.destination.name}, ${r.reference}`}
                    >
                      {tab === "new" ? "Write quotation" : tab === "won" ? "Open trip" : "Open"}
                    </ButtonLink>
                  </li>
                ))}
              </ul>
            );
          }}
        </Loaded>
      </div>
    </>
  );
}
