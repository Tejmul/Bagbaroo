"use client";

import Link from "next/link";
import { PageHeader } from "@/components/layout/shell";
import { Button } from "@/components/ui/button";
import { EmptyState, Loaded } from "@/components/ui/states";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Role } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { ago } from "@/lib/format";
import { noticeLink, useNotices } from "./data";

export function NotificationList({ role }: { role: Role }) {
  const notices = useNotices();
  const read = useAction(
    (ids?: string[]) => take(api.POST("/api/v1/notifications/read", { body: ids ? { ids } : { all: true } })),
    { refresh: [["notifications"]] },
  );
  const unread = notices.data?.pages[0]?.unread ?? 0;
  return (
    <>
      <PageHeader title="Notifications">
        {unread > 0 && (
          <Button kind="quiet" busy={read.isPending} onClick={() => read.mutate(undefined)}>
            Mark all as read
          </Button>
        )}
      </PageHeader>
      <Loaded query={notices}>
        {({ pages }) => {
          const items = pages.flatMap((p) => p.items);
          if (!items.length)
            return <EmptyState>Nothing yet. We will tell you here when something needs you.</EmptyState>;
          return (
            <div className="grid gap-4">
              <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
                {items.map((n) => {
                  const href = noticeLink(role, n.target);
                  const body = (
                    <>
                      <span className="flex items-baseline justify-between gap-4">
                        <span className={cn(!n.readAt && "font-semibold")}>
                          {!n.readAt && (
                            <span className="mr-2 rounded-pill bg-brand-tint px-2 py-0.5 text-caption text-brand">
                              New
                            </span>
                          )}
                          {n.title}
                        </span>
                        <span className="shrink-0 text-small text-muted">{ago(n.createdAt)}</span>
                      </span>
                      <span className="text-small text-muted">{n.body}</span>
                    </>
                  );
                  return (
                    <li key={n.id}>
                      {href ? (
                        <Link
                          href={href}
                          onClick={() => !n.readAt && read.mutate([n.id])}
                          className="grid gap-1 px-4 py-3 hover:bg-page"
                        >
                          {body}
                        </Link>
                      ) : (
                        <div className="grid gap-1 px-4 py-3">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
              {notices.hasNextPage && (
                <Button
                  className="justify-self-center"
                  busy={notices.isFetchingNextPage}
                  onClick={() => void notices.fetchNextPage()}
                >
                  Show older
                </Button>
              )}
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
