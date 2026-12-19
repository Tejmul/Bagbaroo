"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useTrips } from "./data";

/** "Continue your trip to Bali", on Home and My trips. */
export function ContinueTrip() {
  const draft = useTrips().data?.items.find((t) => t.status === "draft");
  if (!draft) return null;
  return (
    <Link
      href={`/plan/${draft.wizardStep}?trip=${draft.id}`}
      className="flex min-h-14 items-center justify-between gap-4 rounded-card border border-brand bg-brand-tint px-4 py-3 text-brand hover:bg-surface"
    >
      <span>
        <span className="block font-semibold">
          Continue your trip{draft.destination ? ` to ${draft.destination.name}` : ""}
        </span>
        <span className="block text-small">Step {draft.wizardStep} of 11. Everything so far is saved.</span>
      </span>
      <ArrowRight className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
    </Link>
  );
}
