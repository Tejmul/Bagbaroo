"use client";

import { useRouter } from "next/navigation";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, Facts } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { type AdminTrip } from "@/features/trips/status";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import { date, dateTime, money } from "@/lib/format";
import { path, refresh } from "./shared";

export function FinalTab({ t }: { t: AdminTrip }) {
  const router = useRouter();
  const editor = `/admin/requests/${t.id}/quotation`;
  const q = t.finalQuotation;
  const revise = useAction(
    () => take(api.POST("/api/v1/admin/trip-requests/{id}/final-quotation/revise", path(t.id))),
    { refresh, onDone: () => router.push(editor) },
  );
  if (!q)
    return (
      <EmptyState action={<ButtonLink href="?tab=vendors">See vendor quotations</ButtonLink>}>
        Choose a vendor quotation to start from, or write one yourself.
      </EmptyState>
    );
  const words = {
    draft: "Not sent yet",
    sent: "Sent, waiting for an answer",
    changes_requested: "Changes asked for",
    accepted: "Accepted",
    declined: "Declined",
    expired: "Expired",
    superseded: "Replaced",
  }[q.status];
  const canRevise = ["quotation_sent", "changes_requested", "expired"].includes(t.status) && q.status !== "draft";
  return (
    <Card className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lead font-semibold">Version {q.version}</h2>
          <p className="text-muted">
            {words}
            {q.validUntil && q.status === "sent" && `, valid until ${dateTime(q.validUntil)}`}
            {q.validUntil && q.status === "expired" && ` on ${date(q.validUntil)}`}
          </p>
        </div>
        <p className="price text-h2">{money(q.total)}</p>
      </div>
      {q.vendorTotal && q.difference && (
        <Facts
          items={[
            [
              "Vendor's total",
              <span key="v" className="tabular">
                {money(q.vendorTotal)}
              </span>,
            ],
            [
              "Difference",
              <span key="d" className="tabular">
                {money(q.difference)}
              </span>,
            ],
          ]}
        />
      )}
      {q.userNote && (
        <blockquote className="whitespace-pre-line break-words border-l-2 border-brand pl-4">
          <span className="block text-small text-muted">The traveller wrote</span>
          {q.userNote}
        </blockquote>
      )}
      <div className="flex flex-wrap gap-3">
        <ButtonLink href={editor}>{q.status === "draft" ? "Open the editor" : "View quotation"}</ButtonLink>
        {canRevise && (
          <Button busy={revise.isPending} onClick={() => revise.mutate()}>
            Make a new version
          </Button>
        )}
      </div>
    </Card>
  );
}
