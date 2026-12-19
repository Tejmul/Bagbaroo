"use client";

import { useState } from "react";
import { PageHeader } from "@/components/layout/shell";
import { ButtonLink } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { FilterChips } from "@/components/ui/filter-chips";
import { ShowMore } from "@/components/ui/more";
import { SearchBox } from "@/components/ui/search";
import { EmptyState, Loaded, RowsSkeleton } from "@/components/ui/states";
import { StatusChip } from "@/components/ui/status-chip";
import { ADMIN_STATES, adminStatus, type AdminTrip } from "@/features/trips/status";
import { dateRange, people } from "@/lib/format";
import { useAdminTrips } from "./data";

const NEXT: Partial<Record<AdminTrip["status"], [string, string]>> = {
  pending_admin: ["Review", "trip"],
  quotes_received: ["Finalise", "vendors"],
  no_quotes: ["Find vendors", "vendors"],
  changes_requested: ["Make changes", "final"],
  expired: ["Send again", "final"],
};

/** A3 */
export function AdminRequests() {
  const [status, setStatus] = useState<AdminTrip["status"]>();
  const [q, setQ] = useState("");
  const trips = useAdminTrips({ status, q: q || undefined });
  return (
    <>
      <PageHeader title="Requests" />
      <div className="grid gap-4">
        <SearchBox label="Find by reference, name or phone" onSearch={setQ} />
        <FilterChips label="Status" options={ADMIN_STATES} value={status} onChange={setStatus} />
        <Loaded query={trips} skeleton={<RowsSkeleton />}>
          {({ pages }) => {
            const rows = pages.flatMap((p) => p.items);
            if (!rows.length)
              return (
                <EmptyState>
                  {q || status
                    ? "No request matches."
                    : "No requests yet. They appear here as soon as a traveller sends one."}
                </EmptyState>
              );
            return (
              <>
                <DataTable
                  caption="Requests"
                  rows={rows}
                  rowKey={(t) => t.id}
                  columns={[
                    { head: "Reference", cell: (t) => <span className="font-mono">{t.reference}</span> },
                    { head: "Destination", main: true, cell: (t) => t.destination?.name ?? "Not chosen" },
                    { head: "Traveller", cell: (t) => t.user.displayName || "No name yet" },
                    {
                      head: "Dates",
                      cell: (t) =>
                        t.departAt && t.nights
                          ? dateRange(t.departAt, t.nights, t.destination?.timezone)
                          : "Not chosen",
                    },
                    { head: "Group", cell: (t) => people(t) },
                    {
                      head: "Plan",
                      cell: (t) => (t.planType === "basic" ? "Basic" : t.planType ? "Own" : "Not chosen"),
                    },
                    {
                      head: "Status",
                      cell: (t) => {
                        const s = adminStatus(t);
                        return (
                          <span className="grid justify-items-start gap-0.5 max-md:justify-items-end">
                            <StatusChip chip={s.chip} until={s.until} />
                            <span className="text-caption text-muted">{s.words}</span>
                          </span>
                        );
                      },
                    },
                  ]}
                  action={(t) => {
                    const next = t.booking ? undefined : NEXT[t.status];
                    return (
                      <ButtonLink
                        href={`/admin/requests/${t.id}${next ? `?tab=${next[1]}` : ""}`}
                        className="min-h-9 whitespace-nowrap px-3 text-small pointer-coarse:min-h-11 max-md:min-h-11"
                        aria-label={`${next?.[0] ?? "Open"}: ${t.reference}`}
                      >
                        {next?.[0] ?? "Open"}
                      </ButtonLink>
                    );
                  }}
                />
                <ShowMore query={trips} />
              </>
            );
          }}
        </Loaded>
      </div>
    </>
  );
}
