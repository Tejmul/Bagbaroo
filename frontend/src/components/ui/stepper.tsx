"use client";

import { Minus, Plus } from "lucide-react";
import { useId, type ReactNode } from "react";

const button =
  "grid size-12 shrink-0 place-items-center rounded-control border border-brand bg-surface text-brand transition-colors duration-150 enabled:hover:bg-brand-tint disabled:border-line disabled:text-muted";

/** − 3 + */
export function Stepper({
  label,
  hint,
  value,
  onChange,
  min = 0,
  max = 30,
  noun = "",
}: {
  label: string;
  hint?: ReactNode;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  noun?: string;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex items-center justify-between gap-4">
      <div>
        <p id={id} className="font-semibold">
          {label}
        </p>
        {hint && <p className="text-small text-muted">{hint}</p>}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={button}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
          aria-label={`Fewer: ${label}`}
        >
          <Minus className="size-5" strokeWidth={2} aria-hidden />
        </button>
        <output aria-live="polite" className="tabular min-w-10 text-center text-h3 font-semibold">
          {value}
          {noun && <span className="sr-only"> {noun}</span>}
        </output>
        <button
          type="button"
          className={button}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
          aria-label={`More: ${label}`}
        >
          <Plus className="size-5" strokeWidth={2} aria-hidden />
        </button>
      </div>
    </div>
  );
}
