"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { day, longMonth } from "@/lib/format";

export interface CalendarDay {
  date: string;
  state: "open" | "closed" | "full";
  /** For the admin: "2/3" trips starting, a reason, or an unsaved change. */
  note?: string;
  changed?: boolean;
}
interface Props {
  month: string;
  onMonth: (month: string) => void;
  days: CalendarDay[] | undefined;
  selected?: string | null;
  /** Closed and full dates can only be pressed by the admin. */
  editable?: boolean;
  onPick: (date: string, extend: boolean) => void;
  onDrag?: (date: string) => void;
  legend?: ReactNode;
}

export const thisMonth = () => new Date().toISOString().slice(0, 7);
export function addMonths(month: string, n: number) {
  const d = new Date(`${month}-15T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
}
const WORDS = { open: "available", closed: "not available", full: "full" } as const;
const nav =
  "grid size-11 place-items-center rounded-control border border-brand text-brand enabled:hover:bg-brand-tint disabled:border-line disabled:text-muted";

/** One month, Monday first. The same calendar for the traveller (choose) and the admin (open and close). */
export function MonthCalendar({ month, onMonth, days, selected, editable = false, onPick, onDrag, legend }: Props) {
  const first = (new Date(`${month}-01T12:00:00Z`).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
  const byDate = new Map(days?.map((d) => [d.date, d]));
  const cells = [
    ...Array<null>(first).fill(null),
    ...Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
  ];
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, w) => cells.slice(w * 7, w * 7 + 7));
  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Month before"
          className={nav}
          disabled={month <= thisMonth()}
          onClick={() => onMonth(addMonths(month, -1))}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <p aria-live="polite" className="text-lead font-semibold">
          {longMonth(month)}
        </p>
        <button
          type="button"
          aria-label="Next month"
          className={nav}
          disabled={month >= addMonths(thisMonth(), 18)}
          onClick={() => onMonth(addMonths(month, 1))}
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
      <table className="w-full table-fixed border-separate border-spacing-1" aria-busy={!days || undefined}>
        <caption className="sr-only">{longMonth(month)}</caption>
        <thead>
          <tr className="text-caption text-muted">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <th key={d} scope="col" className="font-semibold">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, w) => (
            <tr key={w}>
              {week.map((iso, i) => {
                if (!iso) return <td key={i} />;
                const info = byDate.get(iso);
                const state = info?.state ?? "closed";
                const on = selected === iso;
                return (
                  <td key={iso} className="p-0">
                    <button
                      type="button"
                      disabled={!info || (!editable && state !== "open")}
                      aria-pressed={on}
                      aria-label={`${day(iso)}, ${info ? WORDS[state] : "loading"}${info?.note ? `, ${info.note}` : ""}${info?.changed ? ", not saved yet" : ""}`}
                      onPointerDown={(e) => {
                        if (editable && onDrag && e.pointerType === "mouse") onPick(iso, e.shiftKey);
                      }}
                      onPointerEnter={(e) => {
                        if (onDrag && e.pointerType === "mouse" && e.buttons === 1) onDrag(iso);
                      }}
                      onClick={(e) => {
                        // With a mouse the admin's press was handled above; keys and touch arrive here.
                        const byMouse = (e.nativeEvent as PointerEvent).pointerType === "mouse" && e.detail > 0;
                        if (!(editable && onDrag && byMouse)) onPick(iso, e.shiftKey);
                      }}
                      className={cn(
                        "tabular relative grid h-12 w-full place-content-center rounded-control border text-body leading-tight transition-colors duration-150",
                        state === "open" && "border-line bg-surface hover:border-brand",
                        state === "closed" && "border-transparent bg-waiting-tint text-muted line-through",
                        state === "full" && "border-transparent bg-brand-tint text-brand",
                        on && "border-brand bg-brand font-semibold text-surface",
                        info?.changed && "ring-2 ring-brand",
                        !info && "animate-pulse",
                      )}
                    >
                      {Number(iso.slice(8))}
                      {info?.note && <span className="block text-caption leading-none no-underline">{info.note}</span>}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {legend}
    </div>
  );
}
