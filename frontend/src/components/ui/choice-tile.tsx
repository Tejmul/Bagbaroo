"use client";

import { Check } from "lucide-react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface Choice<T extends string | number> {
  value: T;
  title: ReactNode;
  text?: ReactNode;
  /** An icon beside the title, or a picture above it. */
  icon?: ReactNode;
  picture?: ReactNode;
  disabled?: boolean;
}

type Props<T extends string | number> = {
  legend: string;
  /** Show the question above the tiles; hidden when the page title already asks it. */
  showLegend?: boolean;
  choices: Choice<T>[];
  /** Short words side by side, three to a row on a phone. */
  dense?: boolean;
  className?: string;
} & (
  | { many?: false; value: T | null; onChange: (value: T) => void }
  | { many: true; value: T[]; onChange: (value: T[]) => void }
);

/** Choices are big buttons, not dropdowns. Real radio buttons and checkboxes underneath, so keys work as expected. */
export function ChoiceTiles<T extends string | number>(props: Props<T>) {
  const { legend, showLegend, choices, dense, className } = props;
  const name = useId();
  const chosen = (v: T) => (props.many ? props.value.includes(v) : props.value === v);
  const pick = (v: T) => {
    if (!props.many) props.onChange(v);
    else props.onChange(chosen(v) ? props.value.filter((x) => x !== v) : [...props.value, v]);
  };
  return (
    <fieldset className="min-w-0">
      <legend className={showLegend ? "mb-2 font-semibold" : "sr-only"}>{legend}</legend>
      <div className={cn("grid", dense ? "gap-2" : "gap-3", className)}>
        {choices.map((c) => {
          const on = chosen(c.value);
          return (
            <label
              key={c.value}
              className={cn(
                "focus-within-ring relative flex min-h-14 overflow-hidden rounded-card border transition-colors duration-150",
                c.picture ? "flex-col" : dense ? "items-center px-2.5 py-3" : "items-center gap-3 px-4 py-3",
                on ? "border-brand bg-brand-tint ring-1 ring-brand" : "border-line bg-surface hover:border-brand",
                c.disabled && "cursor-not-allowed opacity-50",
              )}
            >
              <input
                type={props.many ? "checkbox" : "radio"}
                name={name}
                checked={on}
                disabled={c.disabled}
                onChange={() => pick(c.value)}
                className="sr-only"
              />
              {c.picture}
              <span
                className={cn("flex min-w-0 flex-1 items-center", dense ? "gap-1" : "gap-3", c.picture && "px-4 py-3")}
              >
                {c.icon && <span className="shrink-0 text-brand [&_svg]:size-6">{c.icon}</span>}
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{c.title}</span>
                  {c.text && <span className="block text-small text-muted">{c.text}</span>}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "grid shrink-0 place-items-center rounded-pill border",
                    dense ? "size-5" : "size-6",
                    on ? "border-brand bg-brand text-surface" : "border-line",
                    !props.many || "rounded-[6px]",
                  )}
                >
                  {on && <Check className="size-4" strokeWidth={3} />}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
