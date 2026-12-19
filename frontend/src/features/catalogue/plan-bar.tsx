"use client";

import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useIsRole } from "@/features/trips/data";

/** The page's one next step, always in reach at the bottom of a phone. On a laptop it sits near the top of the page instead. */
export function PlanBar({ href, children }: { href: string; children: string }) {
  const user = useIsRole("user");
  return (
    <div
      className={cn(
        "sticky z-20 -mx-4 border-t border-line bg-surface p-3 md:hidden",
        user ? "bottom-[calc(4.5rem+env(safe-area-inset-bottom))]" : "bottom-0",
      )}
    >
      <ButtonLink kind="primary" href={href} wide>
        {children}
      </ButtonLink>
    </div>
  );
}
