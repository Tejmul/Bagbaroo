"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface Tab {
  key: string;
  label: ReactNode;
  count?: number;
}
/** Which tab is open lives in the address, so Back and shared links work. */
export function useTab(tabs: readonly { key: string }[], param = "tab") {
  const value = useSearchParams().get(param);
  return tabs.some((t) => t.key === value) ? value! : tabs[0].key;
}
export function Tabs({
  tabs,
  current,
  label,
  param = "tab",
}: {
  tabs: Tab[];
  current: string;
  label: string;
  param?: string;
}) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
      <ul className="flex gap-2">
        {tabs.map((t) => (
          <li key={t.key}>
            <Link
              href={`?${param}=${t.key}`}
              replace
              scroll={false}
              aria-current={t.key === current ? "page" : undefined}
              className={cn(
                "inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-pill border px-4 text-small font-semibold",
                t.key === current
                  ? "border-brand bg-brand text-surface"
                  : "border-line bg-surface text-ink hover:border-brand",
              )}
            >
              {t.label}
              {t.count !== undefined && (
                <span className={cn("tabular font-normal", t.key === current ? "text-surface" : "text-muted")}>
                  {t.count}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
