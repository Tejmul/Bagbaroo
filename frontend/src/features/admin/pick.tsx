"use client";

import { Checkbox } from "@/components/ui/field";
import { EmptyState, Loaded } from "@/components/ui/states";
import { useDestinations, useVendors } from "./data";

/** Tick the destinations a vendor serves. */
export function PickDestinations({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  return (
    <fieldset>
      <legend className="font-semibold">Destinations they serve</legend>
      <Loaded query={useDestinations()}>
        {({ items }) => (
          <div className="mt-1 grid max-h-64 overflow-y-auto sm:grid-cols-2">
            {items.map((d) => (
              <Checkbox
                key={d.id}
                label={d.name}
                checked={value.includes(d.id)}
                onChange={(e) => onChange(e.target.checked ? [...value, d.id] : value.filter((x) => x !== d.id))}
              />
            ))}
          </div>
        )}
      </Loaded>
    </fieldset>
  );
}

/** Active vendors, the ones who serve the destination first. */
export function PickVendors({
  value,
  onChange,
  without,
  destinationId,
  one = false,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  without: string[];
  destinationId?: string;
  one?: boolean;
}) {
  return (
    <Loaded query={useVendors("active")}>
      {({ items }) => {
        const serves = (v: (typeof items)[number]) => v.destinations.some((d) => d.id === destinationId);
        const list = items.filter((v) => !without.includes(v.id)).sort((a, b) => Number(serves(b)) - Number(serves(a)));
        if (!list.length) return <EmptyState>No other active vendor. Invite one under Vendors first.</EmptyState>;
        return (
          <div className="grid max-h-72 divide-y divide-line overflow-y-auto">
            {list.map((v) => (
              <Checkbox
                key={v.id}
                label={v.companyName}
                hint={
                  serves(v)
                    ? "Serves this destination"
                    : v.destinations.map((d) => d.name).join(", ") || "No destinations yet"
                }
                checked={value.includes(v.id)}
                onChange={(e) =>
                  onChange(
                    one
                      ? e.target.checked
                        ? [v.id]
                        : []
                      : e.target.checked
                        ? [...value, v.id]
                        : value.filter((x) => x !== v.id),
                  )
                }
              />
            ))}
          </div>
        );
      }}
    </Loaded>
  );
}
