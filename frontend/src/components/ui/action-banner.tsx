import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { StatusChip, type Chip } from "./status-chip";

/** The top of a trip: the one next action, or who the person is waiting for. Tinted orange only for "Your move". */
export function ActionBanner({
  chip,
  until,
  title,
  children,
  action,
}: {
  chip: Chip;
  until?: string | null;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section
      aria-label="What happens next"
      className={cn(
        "grid gap-3 rounded-card border p-4 md:p-5",
        chip === "Your move" ? "border-primary-action-edge/40 bg-primary-action-tint" : "border-line bg-surface",
      )}
    >
      <StatusChip chip={chip} until={until} className="justify-self-start" />
      <div className="grid gap-1">
        <h2 className="text-lead font-semibold">{title}</h2>
        {children && <div className="text-body text-waiting">{children}</div>}
      </div>
      {action && <div className="flex flex-col gap-2 md:flex-row [&>*]:max-md:w-full">{action}</div>}
    </section>
  );
}
