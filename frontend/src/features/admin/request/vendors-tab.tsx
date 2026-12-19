"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { EmptyState, Loaded } from "@/components/ui/states";
import { openFile } from "@/features/files/upload";
import { QuotationDocument } from "@/features/quotation/quotation-document";
import { type AdminTrip } from "@/features/trips/status";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Dto } from "@/lib/api/types";
import { ago, dateTime, instant, isoDay, INDIA, money } from "@/lib/format";
import { useVendorQuotations } from "../data";
import { PickVendors } from "../pick";
import { path, refresh, QUOTING } from "./shared";

const INVITE_WORDS: Record<Dto<"RequestVendorDto">["status"], string> = {
  invited: "Not opened yet",
  viewed: "Reading the request",
  quoted: "Quotation sent",
  declined: "Cannot do this trip",
  selected: "Chosen",
  not_selected: "Not chosen",
};

export function VendorsTab({ t }: { t: AdminTrip }) {
  const router = useRouter();
  const quotations = useVendorQuotations(t.id);
  const [dialog, setDialog] = useState<"add" | "deadline" | null>(null);
  const [using, setUsing] = useState<Dto<"AdminVendorQuotationDto"> | "own" | null>(null);
  const [removing, setRemoving] = useState<Dto<"RequestVendorDto"> | null>(null);
  const editor = `/admin/requests/${t.id}/quotation`;
  const start = useAction(
    (source?: string) =>
      take(
        api.POST("/api/v1/admin/trip-requests/{id}/final-quotation", {
          ...path(t.id),
          body: { sourceVendorQuotationId: source },
        }),
      ),
    { refresh, onDone: () => router.push(editor) },
  );
  const withdraw = useAction(
    (vendorId: string) =>
      take(
        api.DELETE("/api/v1/admin/trip-requests/{id}/vendors/{vendorId}", { params: { path: { id: t.id, vendorId } } }),
      ),
    { refresh, done: "Vendor removed from this request", onDone: () => setRemoving(null) },
  );
  const openAttachment = useAction(openFile);
  const quoting = QUOTING.includes(t.status);
  const writable = quoting || t.status === "changes_requested" || t.status === "expired";
  const working = t.vendors.filter((v) => v.status === "invited" || v.status === "viewed");
  const hasDraft = t.finalQuotation?.status === "draft";
  const begin = (from: Dto<"AdminVendorQuotationDto"> | "own") =>
    hasDraft ? setUsing(from) : start.mutate(from === "own" ? undefined : from.id);
  return (
    <div className="grid gap-5">
      <Card>
        <CardTitle
          aside={
            <div className="flex flex-wrap gap-2">
              {quoting && working.length > 0 && <Button onClick={() => setDialog("deadline")}>Change deadline</Button>}
              {quoting && <Button onClick={() => setDialog("add")}>Add vendors</Button>}
            </div>
          }
        >
          Vendors asked
        </CardTitle>
        {t.vendors.length ? (
          <ul className="divide-y divide-line">
            {t.vendors.map((v) => (
              <li key={v.vendorId} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2">
                <div>
                  <Link href={`/admin/vendors/${v.vendorId}`} className="font-semibold text-brand hover:underline">
                    {v.companyName}
                  </Link>
                  <p className="text-small text-muted">
                    {INVITE_WORDS[v.status]}
                    {working.includes(v) && ` · until ${dateTime(v.respondBy)}`}
                    {v.declineReason && `: “${v.declineReason}”`}
                  </p>
                </div>
                {quoting && working.includes(v) && (
                  <Button kind="quiet" onClick={() => setRemoving(v)} aria-label={`Remove ${v.companyName}`}>
                    Remove
                  </Button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">Nobody yet.</p>
        )}
      </Card>
      <Loaded query={quotations}>
        {({ items }) =>
          items.length ? (
            <div className="grid gap-4 lg:grid-cols-[repeat(auto-fit,minmax(20rem,1fr))] lg:items-start">
              {items.map((q) => (
                <Card key={q.id} className="grid gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-semibold">{q.companyName}</h2>
                      <p className="text-small text-muted">sent {q.submittedAt && ago(q.submittedAt)}</p>
                    </div>
                    <p className="price text-h3">{money(q.total)}</p>
                  </div>
                  {q.notesToAdmin && (
                    <p className="whitespace-pre-line break-words rounded-control bg-page p-3 text-small">
                      <span className="font-semibold">Note to you: </span>
                      {q.notesToAdmin}
                    </p>
                  )}
                  {q.attachmentFileIds.map((f, i) => (
                    <Button
                      key={f}
                      kind="quiet"
                      className="justify-self-start"
                      onClick={() => openAttachment.mutate(f)}
                    >
                      Open file {i + 1}
                    </Button>
                  ))}
                  <details>
                    <summary className="min-h-11 cursor-pointer content-center font-semibold text-brand">
                      See the whole quotation
                    </summary>
                    <QuotationDocument summary={q.summary} content={q.content} total={q.total} />
                  </details>
                  {writable && (
                    <Button
                      busy={start.isPending}
                      onClick={() => begin(q)}
                      aria-label={`Use this one: ${q.companyName}`}
                    >
                      Use this one
                    </Button>
                  )}
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              action={
                writable && (
                  <Button busy={start.isPending} onClick={() => begin("own")}>
                    Write it yourself
                  </Button>
                )
              }
            >
              No vendor quotation yet.
            </EmptyState>
          )
        }
      </Loaded>
      {dialog === "add" && <AddVendors t={t} onClose={() => setDialog(null)} />}
      {dialog === "deadline" && <Deadline t={t} onClose={() => setDialog(null)} />}
      <ConfirmDialog
        open={!!removing}
        danger
        onClose={() => setRemoving(null)}
        title="Remove this vendor?"
        action="Remove"
        busy={withdraw.isPending}
        onConfirm={() => withdraw.mutate(removing!.vendorId)}
      >
        <p>{removing?.companyName} can no longer see or quote this request.</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={!!using}
        onClose={() => setUsing(null)}
        title="Start the final quotation again?"
        action="Start again"
        busy={start.isPending}
        onConfirm={() => start.mutate(using === "own" || !using ? undefined : using.id)}
      >
        <p>You already have an unfinished final quotation. Its text and costs are replaced by this one.</p>
      </ConfirmDialog>
    </div>
  );
}

function AddVendors({ t, onClose }: { t: AdminTrip; onClose: () => void }) {
  const [ids, setIds] = useState<string[]>([]);
  const add = useAction(
    () => take(api.POST("/api/v1/admin/trip-requests/{id}/vendors", { ...path(t.id), body: { vendorIds: ids } })),
    { refresh, done: "Vendors have been asked", onDone: onClose },
  );
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title="Add vendors"
      action="Ask for a quotation"
      disabled={!ids.length}
      busy={add.isPending}
      onConfirm={() => add.mutate()}
    >
      <p>They see the trip details without the traveller&apos;s name or number.</p>
      <PickVendors
        value={ids}
        onChange={setIds}
        without={t.vendors.map((v) => v.vendorId)}
        destinationId={t.destination?.id}
      />
    </ConfirmDialog>
  );
}

function Deadline({ t, onClose }: { t: AdminTrip; onClose: () => void }) {
  const [on, setOn] = useState(() => isoDay(new Date(Date.now() + 86_400_000), INDIA));
  const [at, setAt] = useState("18:00");
  const save = useAction(
    () =>
      take(
        api.PATCH("/api/v1/admin/trip-requests/{id}/deadline", {
          ...path(t.id),
          body: { respondBy: instant(on, at, INDIA) },
        }),
      ),
    { refresh, done: "Deadline changed", onDone: onClose },
  );
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title="Change the deadline"
      action="Save deadline"
      disabled={!on || !at}
      busy={save.isPending}
      onConfirm={() => save.mutate()}
    >
      <p>For every vendor who has not answered yet.</p>
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Day" type="date" value={on} onChange={(e) => setOn(e.target.value)} />
        <TextField label="Time (IST)" type="time" value={at} onChange={(e) => setAt(e.target.value)} />
      </div>
    </ConfirmDialog>
  );
}
