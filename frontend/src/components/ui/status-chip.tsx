"use client";

import { CircleCheck, CircleX, Clock, FilePen, Flag, Hand, Plane } from "lucide-react";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/cn";
import { timeLeft } from "@/lib/format";

/** One vocabulary for every role (DESIGN.md section 6). No other words. */
export type Chip = "Draft" | "Waiting" | "Your move" | "Confirmed" | "On trip" | "Done" | "Closed";

const LOOK: Record<Chip, { style: string; icon: typeof Clock }> = {
  Draft: { style: "bg-waiting-tint text-waiting", icon: FilePen },
  Waiting: { style: "bg-waiting-tint text-waiting", icon: Clock },
  "Your move": { style: "bg-primary-action text-ink", icon: Hand },
  Confirmed: { style: "bg-success-tint text-success", icon: CircleCheck },
  "On trip": { style: "bg-brand-tint text-brand", icon: Plane },
  Done: { style: "bg-success-tint text-success", icon: Flag },
  Closed: { style: "bg-danger-tint text-danger", icon: CircleX },
};

/** `until` adds the time left to a deadline: "Your move · 31h left". */
export function StatusChip({ chip, until, className }: { chip: Chip; until?: string | null; className?: string }) {
  const now = useNow();
  const { style, icon: Icon } = LOOK[chip];
  const left = until && now ? timeLeft(until, now) : null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill px-2.5 py-1 text-caption font-semibold",
        style,
        className,
      )}
    >
      <Icon className="size-3.5 shrink-0" strokeWidth={2} aria-hidden />
      {chip}
      {left && <span className="tabular font-normal">· {left} left</span>}
    </span>
  );
}
