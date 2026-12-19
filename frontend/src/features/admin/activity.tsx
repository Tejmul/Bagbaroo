"use client";

import { useState } from "react";
import { PageHeader } from "@/components/layout/shell";
import { DataTable } from "@/components/ui/data-table";
import { FilterChips } from "@/components/ui/filter-chips";
import { ShowMore } from "@/components/ui/more";
import { EmptyState, Loaded } from "@/components/ui/states";
import { dateTime } from "@/lib/format";
import { useAudit } from "./data";
import { actionWords, details } from "./history";

const ENTITIES = [
  { key: "trip_request", words: "Requests" },
  { key: "booking", words: "Bookings" },
  { key: "vendor", words: "Vendors" },
  { key: "vendor_invitation", words: "Invitations" },
  { key: "profile", words: "People and sign-ins" },
  { key: "package", words: "Packages" },
  { key: "destination", words: "Destinations" },
  { key: "promotion", words: "Promotions" },
  { key: "chat", words: "Chats" },
  { key: "settings", words: "Settings" },
  { key: "chat_alert", words: "Chat alerts" },
];

/** A22: who changed what, and when. Nothing here can be changed or deleted. */
export function Activity() {
  const [entity, setEntity] = useState<string>();
  const audit = useAudit(entity ?? "");
  return (
    <>
      <PageHeader title="Activity" note="Who changed what, and when." />
      <div className="grid gap-4">
        <FilterChips label="Show only" options={ENTITIES} value={entity} onChange={setEntity} />
        <Loaded query={audit}>
          {({ pages }) => {
            const rows = pages.flatMap((p) => p.items);
            if (!rows.length) return <EmptyState>Nothing recorded here yet.</EmptyState>;
            return (
              <>
                <DataTable
                  caption="Activity"
                  rows={rows}
                  rowKey={(a) => a.id}
                  columns={[
                    { head: "When", cell: (a) => <span className="whitespace-nowrap">{dateTime(a.at)}</span> },
                    { head: "Who", cell: (a) => `${a.actorName || "System"} (${a.actorRole})` },
                    { head: "What", main: true, cell: (a) => actionWords(a.action) },
                    { head: "Before", cell: (a) => details(a.before) },
                    { head: "After", cell: (a) => details(a.after) },
                  ]}
                />
                <ShowMore query={audit} />
              </>
            );
          }}
        </Loaded>
      </div>
    </>
  );
}
