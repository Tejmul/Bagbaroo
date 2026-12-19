"use client";

import { cn } from "@/lib/cn";

/** The bar of filters above a table. Pressing the active one again shows everything. */
export function FilterChips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { key: T; words: string }[];
  value: T | undefined;
  onChange: (v: T | undefined) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex gap-2 max-md:-mx-4 max-md:overflow-x-auto max-md:px-4 md:flex-wrap"
    >
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(value === o.key ? undefined : o.key)}
          className={cn(
            "min-h-9 shrink-0 whitespace-nowrap rounded-pill border px-3 text-small pointer-coarse:min-h-11 max-md:min-h-11",
            value === o.key ? "border-brand bg-brand text-surface" : "border-line bg-surface hover:border-brand",
          )}
        >
          {o.words}
        </button>
      ))}
    </div>
  );
}
