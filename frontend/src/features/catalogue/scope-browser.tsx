"use client";

import { useState } from "react";
import { Segmented } from "@/components/ui/segmented";
import { EmptyState } from "@/components/ui/states";
import { inputStyle } from "@/components/ui/field";
import type { Dto } from "@/lib/api/types";
import { DestinationTile, tiles } from "./cards";

export const SCOPES: { value: "domestic" | "international"; label: string }[] = [
  { value: "domestic", label: "Domestic" },
  { value: "international", label: "International" },
];

/** Domestic or International, then photo tiles. A search box appears when there are more than eight. */
export function ScopeBrowser({
  destinations,
  first = "domestic",
}: {
  destinations: Dto<"PublicDestinationDto">[];
  first?: "domestic" | "international";
}) {
  const [scope, setScope] = useState(first);
  const [find, setFind] = useState("");
  const here = destinations.filter((d) => d.scope === scope);
  const shown = here.filter((d) => `${d.name} ${d.country}`.toLowerCase().includes(find.trim().toLowerCase()));
  return (
    <div className="grid gap-4">
      <Segmented
        legend="Where in the world?"
        className="text-ink"
        value={scope}
        onChange={(v) => {
          setScope(v);
          setFind("");
        }}
        options={SCOPES}
      />
      {here.length > 8 && (
        <input
          type="search"
          aria-label="Search destinations"
          placeholder="Search destinations"
          value={find}
          onChange={(e) => setFind(e.target.value)}
          className={`${inputStyle} md:max-w-lg`}
        />
      )}
      {shown.length ? (
        <div className={tiles}>
          {shown.map((d) => (
            <DestinationTile key={d.id} d={d} />
          ))}
        </div>
      ) : (
        <EmptyState>
          {find ? "No destination matches your search." : "No destinations here yet. Please look again soon."}
        </EmptyState>
      )}
    </div>
  );
}
