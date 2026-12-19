"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";

/** A choice between two or three words, drawn as text with a line under the chosen one. Real radio buttons underneath. */
export function Segmented<T extends string>({
  legend,
  options,
  value,
  onChange,
  className,
}: {
  legend: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const name = useId();
  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className="sr-only">{legend}</legend>
      <div className="flex gap-6">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "focus-within-ring inline-flex min-h-11 items-center border-b-2 text-body font-semibold transition-colors duration-200",
              o.value === value ? "border-current" : "border-transparent opacity-60 hover:opacity-100",
            )}
          >
            <input
              type="radio"
              name={name}
              checked={o.value === value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
