"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { EmptyState, Loaded } from "@/components/ui/states";
import { cn } from "@/lib/cn";
import { ago, date } from "@/lib/format";
import { useChats } from "./data";

export function ChatList({ base, empty }: { base: string; empty: ReactNode }) {
  return (
    <Loaded query={useChats()}>
      {({ items }) =>
        !items.length ? (
          <EmptyState>{empty}</EmptyState>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {items.map((c) => (
              <li key={c.id}>
                <Link href={`${base}/${c.id}`} className="grid gap-1 px-4 py-3.5 hover:bg-page">
                  <span className="flex items-baseline justify-between gap-4">
                    <span className="display text-lead">
                      {c.destination}
                      {c.travellerName && <span className="font-sans text-body font-normal"> · {c.travellerName}</span>}
                    </span>
                    <span className="shrink-0 text-small text-muted">{c.lastMessageAt && ago(c.lastMessageAt)}</span>
                  </span>
                  <span className="flex items-center justify-between gap-4">
                    <span className={cn("truncate text-small", c.unread ? "font-semibold" : "text-muted")}>
                      {c.lastMessage}
                    </span>
                    {c.unread > 0 && (
                      <span className="tabular shrink-0 rounded-pill bg-brand px-2 text-caption leading-5 text-surface">
                        {c.unread} new
                      </span>
                    )}
                  </span>
                  <span className="text-caption text-muted">
                    <span className="font-mono">{c.reference}</span>
                    {c.departAt && ` · ${date(c.departAt, c.timezone)}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )
      }
    </Loaded>
  );
}
