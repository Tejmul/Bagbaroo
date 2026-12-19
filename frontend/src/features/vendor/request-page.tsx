"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Paperclip, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/shell";
import { Button, ButtonLink, Why } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextArea } from "@/components/ui/field";
import { RouteLine } from "@/components/ui/route-line";
import { Loaded } from "@/components/ui/states";
import { StatusChip } from "@/components/ui/status-chip";
import { IMAGES_AND_PDF, openFile, openLink, upload } from "@/features/files/upload";
import { QuotationDocument, type Content } from "@/features/quotation/quotation-document";
import { contentTotal, costProblem, QuotationEditor, readyToSave } from "@/features/quotation/quotation-editor";
import { SAVE_WORDS, useAutosave } from "@/features/quotation/use-autosave";
import { requestRoute, requestStatus, type VendorRequest } from "@/features/trips/status";
import { TripFacts } from "@/features/trips/trip-facts";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Dto } from "@/lib/api/types";
import { ago, money, rupees } from "@/lib/format";
import { useMyQuotation, useRequest } from "./data";

type Quotation = Dto<"VendorQuotationDto">;

/** V6. No traveller names or numbers here: the backend does not send any. */
export function VendorRequestPage({ id }: { id: string }) {
  return (
    <Loaded query={useRequest(id)}>
      {(r) => (
        <>
          <PageHeader
            back={<BackLink href="/vendor/requests">Requests</BackLink>}
            title={r.destination.name}
            note={<span className="font-mono">{r.reference}</span>}
          >
            <StatusChip {...requestStatus(r)} />
          </PageHeader>
          <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
            <RequestDetails r={r} />
            <QuotationSide r={r} />
          </div>
        </>
      )}
    </Loaded>
  );
}

function RequestDetails({ r }: { r: VendorRequest }) {
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const decline = useAction(
    () =>
      take(
        api.POST("/api/v1/vendor/requests/{id}/decline", {
          params: { path: { id: r.id } },
          body: { reason: reason.trim() || undefined },
        }),
      ),
    {
      refresh: [["requests"]],
      done: "We will not expect a quotation from you",
      onDone: () => setDeclining(false),
      onError: () => setDeclining(false),
    },
  );
  return (
    <div className="grid gap-4">
      <Card>
        <RouteLine {...requestRoute(r)} />
        {r.bookingId && (
          <ButtonLink kind="primary" href={`/vendor/trips/${r.bookingId}`} className="mt-4">
            Open trip
          </ButtonLink>
        )}
      </Card>
      <Card>
        <CardTitle>{r.planType === "basic" ? "Basic plan" : "Make it your own"}</CardTitle>
        <TripFacts trip={r} timezone={r.destination.timezone} />
      </Card>
      {r.requestMessage && (
        <Card>
          <CardTitle>What the traveller asked for</CardTitle>
          <blockquote className="whitespace-pre-line break-words border-l-2 border-brand pl-4">
            {r.requestMessage}
          </blockquote>
        </Card>
      )}
      {(r.invitationStatus === "invited" || r.invitationStatus === "viewed") && r.canQuote && (
        <Button kind="danger" className="justify-self-start" onClick={() => setDeclining(true)}>
          Cannot do this trip
        </Button>
      )}
      <ConfirmDialog
        open={declining}
        danger
        onClose={() => setDeclining(false)}
        title="Pass on this trip?"
        action="Cannot do this trip"
        busy={decline.isPending}
        onConfirm={() => decline.mutate()}
      >
        <p>We will not wait for a quotation from you for {r.reference}.</p>
        <TextArea
          label="Why? (optional)"
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </ConfirmDialog>
    </div>
  );
}

function QuotationSide({ r }: { r: VendorRequest }) {
  const quotation = useMyQuotation(r.id);
  const [revising, setRevising] = useState(false);
  return (
    <Loaded query={quotation}>
      {(q) => {
        if (r.canQuote && r.invitationStatus !== "declined" && (q.status === "draft" || revising))
          return <Editor r={r} q={q} onSent={() => setRevising(false)} />;
        if (q.status === "draft")
          return <Card className="text-muted">You did not send a quotation for this trip.</Card>;
        return (
          <section className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lead font-semibold">Your quotation</h2>
                <p className="text-small text-muted">
                  Version {q.version}, sent {q.submittedAt && ago(q.submittedAt)}
                </p>
              </div>
              {r.canQuote && <Button onClick={() => setRevising(true)}>Change quotation</Button>}
            </div>
            <QuotationDocument summary={q.summary} content={q.content} total={q.total} />
            {q.notesToAdmin && (
              <Card>
                <CardTitle>Your note to us</CardTitle>
                <p className="whitespace-pre-line">{q.notesToAdmin}</p>
              </Card>
            )}
          </section>
        );
      }}
    </Loaded>
  );
}

function Editor({ r, q, onSent }: { r: VendorRequest; q: Quotation; onSent: () => void }) {
  const client = useQueryClient();
  const router = useRouter();
  const [content, setContent] = useState<Content>(q.content);
  const [notes, setNotes] = useState(q.notesToAdmin);
  const [files, setFiles] = useState(q.attachmentFileIds);
  const [asking, setAsking] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const path = { params: { path: { id: r.id } } };
  const key = ["requests", r.id, "quotation"];

  const save = useAutosave((v: { content: Content; notes: string; files: string[] }) =>
    take(
      api.PUT("/api/v1/vendor/requests/{id}/quotation", {
        ...path,
        body: { content: readyToSave(v.content), currency: "INR", notesToAdmin: v.notes, attachmentFileIds: v.files },
      }),
    ),
  );
  const change = (patch: Partial<{ content: Content; notes: string; files: string[] }>) => {
    const next = { content, notes, files, ...patch };
    setContent(next.content);
    setNotes(next.notes);
    setFiles(next.files);
    save.change(next);
  };
  const preview = useAction(() =>
    openLink(save.flush().then(() => take(api.POST("/api/v1/vendor/requests/{id}/quotation/preview-pdf", path)))),
  );
  const attach = useAction((file: File) => upload(file, "vendor_quotation_attachment", r.id), {
    onDone: (f) => change({ files: [...files, f.id] }),
  });
  const open = useAction(openFile);
  const send = useAction(
    async () => {
      await save.flush();
      return take(api.POST("/api/v1/vendor/requests/{id}/quotation/send", path));
    },
    {
      done: "Quotation sent to admin",
      onDone: async (sent) => {
        client.setQueryData(key, sent);
        await client.invalidateQueries({ queryKey: ["requests"] });
        onSent();
        router.replace("/vendor/requests?tab=sent");
      },
      onError: () => setAsking(false),
    },
  );
  const total = contentTotal(content);
  const missing = costProblem(content) ?? (total ? "" : "Add the cost to send this quotation.");
  const label = r.planType === "basic" && q.version === 1 ? "Confirm and send to admin" : "Send to admin";
  return (
    <Card className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lead font-semibold">Quotation</h2>
        <p role="status" className="text-small text-muted">
          {SAVE_WORDS[save.state]}
          {save.state === "failed" && save.error && `: ${save.error.message}`}
        </p>
      </div>
      <QuotationEditor content={content} summary={q.summary} onChange={(c) => change({ content: c })} />
      <TextArea
        label="Note to admin"
        hint="The traveller never sees this."
        rows={3}
        maxLength={2000}
        value={notes}
        onChange={(e) => change({ notes: e.target.value })}
      />
      <div className="grid justify-items-start gap-2">
        <p className="font-semibold">Files for the admin (optional)</p>
        {files.map((f, i) => (
          <div key={f} className="flex items-center gap-1">
            <Button kind="quiet" onClick={() => open.mutate(f)}>
              <Paperclip strokeWidth={1.75} aria-hidden />
              Open file {i + 1}
            </Button>
            <button
              type="button"
              aria-label={`Remove file ${i + 1}`}
              onClick={() => change({ files: files.filter((x) => x !== f) })}
              className="grid size-11 place-items-center rounded-control text-muted hover:bg-page"
            >
              <X className="size-5" strokeWidth={1.75} aria-hidden />
            </button>
          </div>
        ))}
        <input
          ref={picker}
          type="file"
          hidden
          accept={IMAGES_AND_PDF}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) attach.mutate(file);
          }}
        />
        <Button busy={attach.isPending} disabled={files.length >= 5} onClick={() => picker.current?.click()}>
          Add file
        </Button>
      </div>
      <div className="grid gap-2 border-t border-line pt-4">
        <Why show={!!missing}>{missing}</Why>
        <div className="flex flex-wrap justify-end gap-3 [&>*]:max-md:w-full">
          <Button busy={preview.isPending} disabled={!!costProblem(content)} onClick={() => preview.mutate()}>
            Preview PDF
          </Button>
          <Button kind="primary" disabled={!!missing} onClick={() => setAsking(true)}>
            {label}
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title="Send this quotation?"
        action={label}
        busy={send.isPending}
        onConfirm={() => send.mutate()}
      >
        <p>
          The admin receives your quotation for {r.destination.name}, {money({ amount: total, currency: "INR" })} in
          total. You can still change it until the admin finalises it.
        </p>
        {r.planType === "basic" && q.version === 1 && total !== q.total.amount && (
          <p className="text-muted">You changed the cost from {rupees(q.total.amount)}.</p>
        )}
      </ConfirmDialog>
    </Card>
  );
}
