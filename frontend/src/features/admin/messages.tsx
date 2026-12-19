"use client";

import { useState } from "react";
import { PageHeader } from "@/components/layout/shell";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState, Loaded } from "@/components/ui/states";
import { Tabs, useTab } from "@/components/ui/tabs";
import { ChatList } from "@/features/chat/chat-list";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Dto } from "@/lib/api/types";
import { ago } from "@/lib/format";
import { useAlerts } from "./data";

const KIND: Record<Dto<"ChatAlertDto">["kind"], string> = {
  phone: "Phone number",
  email: "Email address",
  link: "Link",
  handle: "Social media name",
};
const ROLE = { user: "traveller", vendor: "vendor", admin: "admin" } as const;

/** A8 */
export function AdminMessages() {
  const open = useAlerts(false);
  const tabs = [
    { key: "chats", label: "Chats" },
    { key: "alerts", label: "Hidden contact details", count: open.data?.items.length },
  ];
  const tab = useTab(tabs);
  return (
    <>
      <PageHeader title="Messages" />
      <div className="grid gap-5">
        <Tabs label="Messages" tabs={tabs} current={tab} />
        {tab === "chats" ? (
          <ChatList base="/admin/messages" empty="A chat opens for every trip that is paid." />
        ) : (
          <Alerts />
        )}
      </div>
    </>
  );
}

function Alerts() {
  const [past, setPast] = useState(false);
  const alerts = useAlerts(past);
  const resolve = useAction(
    (id: string) => take(api.POST("/api/v1/admin/chat-alerts/{id}/resolve", { params: { path: { id } } })),
    { refresh: [["alerts"], ["admin-trips", "today"]], done: "Marked as handled" },
  );
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted">
          Someone wrote contact details in a chat. The other side saw [hidden]. Only you see the original.
        </p>
        <Button kind="quiet" onClick={() => setPast(!past)}>
          {past ? "Show open alerts" : "Show handled alerts"}
        </Button>
      </div>
      <Loaded query={alerts}>
        {({ items }) =>
          items.length ? (
            <ul className="divide-y divide-line rounded-card border border-line bg-surface">
              {items.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
                  <div className="min-w-0 max-w-[68ch]">
                    <p>
                      <span className="font-semibold">{KIND[a.kind]}</span> from {a.senderName} ({ROLE[a.senderRole]}) ·{" "}
                      <span className="font-mono text-small">{a.reference}</span>
                    </p>
                    <p className="break-words text-small">“{a.text}”</p>
                    <p className="text-small text-muted">{ago(a.createdAt)}</p>
                  </div>
                  <div className="flex gap-2">
                    <ButtonLink href={`/admin/messages/${a.chatId}`}>Open chat</ButtonLink>
                    {!a.resolvedAt && (
                      <Button
                        kind="quiet"
                        busy={resolve.isPending && resolve.variables === a.id}
                        onClick={() => resolve.mutate(a.id)}
                      >
                        Mark as handled
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState>
              {past ? "No handled alerts." : "No open alerts. Nobody has tried to share contact details."}
            </EmptyState>
          )
        }
      </Loaded>
    </div>
  );
}
