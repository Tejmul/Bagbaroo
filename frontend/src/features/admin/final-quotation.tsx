"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/shell";
import { Button, ButtonLink, Why } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { Loaded } from "@/components/ui/states";
import { openLink } from "@/features/files/upload";
import { QuotationDocument, type Content } from "@/features/quotation/quotation-document";
import { contentTotal, costProblem, QuotationEditor, readyToSave } from "@/features/quotation/quotation-editor";
import { RichTextEditor } from "@/features/quotation/rich-text-editor";
import { SAVE_WORDS, useAutosave } from "@/features/quotation/use-autosave";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Dto, RichDoc } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { dateTime, INDIA, instant, isoDay, money, plural, time } from "@/lib/format";
import { useFinalQuotation, useSettings } from "./data";

type Final = Dto<"AdminFinalQuotationDto">;
interface Draft {
  content: Content;
  terms: RichDoc;
  validUntil: string | null;
}
const path = (id: string) => ({ params: { path: { id } } });

/** A5 */
export function FinalQuotationPage({ id }: { id: string }) {
  return (
    <>
      <Loaded query={useFinalQuotation(id)}>
        {(q) =>
          q.status === "draft" ? (
            <Editor key={`${q.version}-${q.sourceVendorName}`} id={id} q={q} />
          ) : (
            <Sent id={id} q={q} />
          )
        }
      </Loaded>
    </>
  );
}

const Back = ({ id }: { id: string }) => <BackLink href={`/admin/requests/${id}?tab=final`}>Request</BackLink>;

function Sent({ id, q }: { id: string; q: Final }) {
  return (
    <div className="mx-auto max-w-[760px]">
      <PageHeader
        back={<Back id={id} />}
        title={`Quotation, version ${q.version}`}
        note={
          q.sentAt ? `Sent ${dateTime(q.sentAt)}. To change it, make a new version on the request page.` : undefined
        }
      />
      <QuotationDocument
        header={q.header}
        footer={q.footer}
        summary={q.summary}
        content={q.content}
        total={q.total}
        terms={q.terms}
      />
    </div>
  );
}

function Editor({ id, q }: { id: string; q: Final }) {
  const router = useRouter();
  const hours = useSettings().data?.quotationValidityHours;
  const [draft, setDraft] = useState<Draft>({ content: q.content, terms: q.terms, validUntil: q.validUntil });
  const [side, setSide] = useState<"edit" | "see">("edit");
  const [asking, setAsking] = useState(false);
  const [found, setFound] = useState<string | null>(null);

  const save = useAutosave((d: Draft) =>
    take(
      api.PUT("/api/v1/admin/trip-requests/{id}/final-quotation", {
        ...path(id),
        body: { ...d, content: readyToSave(d.content) },
      }),
    ),
  );
  const change = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    save.change(next);
  };
  const preview = useAction(() =>
    openLink(
      save.flush().then(() => take(api.POST("/api/v1/admin/trip-requests/{id}/final-quotation/preview-pdf", path(id)))),
    ),
  );
  const send = useAction(
    async () => {
      await save.flush();
      return take(
        api.POST("/api/v1/admin/trip-requests/{id}/final-quotation/send", {
          ...path(id),
          body: { confirmVendorIdentifiers: found !== null },
        }),
      );
    },
    {
      refresh: [["admin-trips"]],
      onDone: () => router.replace(`/admin/requests/${id}/sent`),
      onError: (e) => {
        if (e.code === "VENDOR_DETAILS_FOUND") {
          setFound(e.fields.found ?? "");
          return true;
        }
        setAsking(false);
      },
    },
  );
  const total = { amount: contentTotal(draft.content), currency: q.total.currency };
  const missing = costProblem(draft.content) ?? (total.amount ? "" : "Add the cost to send this quotation.");
  const difference = q.sourceVendorTotal && {
    amount: total.amount - q.sourceVendorTotal.amount,
    currency: total.currency,
  };
  const until = draft.validUntil;
  return (
    <>
      <PageHeader
        back={<Back id={id} />}
        title={`Quotation, version ${q.version}`}
        note={q.sourceVendorName ? `Started from ${q.sourceVendorName}` : "Written by you"}
      >
        <p role="status" className="text-small text-muted">
          {SAVE_WORDS[save.state]}
          {save.state === "failed" && save.error && `: ${save.error.message}`}
        </p>
        <Button busy={preview.isPending} disabled={!!costProblem(draft.content)} onClick={() => preview.mutate()}>
          Preview PDF
        </Button>
        <Button kind="primary" disabled={!!missing} onClick={() => setAsking(true)}>
          Send quotation
        </Button>
      </PageHeader>
      <div className="grid gap-4">
        <Why show={!!missing}>{missing}</Why>
        {q.userNote && (
          <Card className="border-primary-action-edge/40 bg-primary-action-tint">
            <CardTitle>The traveller asked for</CardTitle>
            <p className="whitespace-pre-line break-words">{q.userNote}</p>
          </Card>
        )}
        {q.sourceVendorTotal && difference && (
          <Card className="flex flex-wrap gap-x-12 gap-y-3">
            {[
              ["Vendor's total", money(q.sourceVendorTotal)],
              ["Your total", money(total)],
              ["Difference", money(difference)],
            ].map(([label, amount]) => (
              <div key={label}>
                <p className="text-small text-muted">{label}</p>
                <p className="price text-h3">{amount}</p>
              </div>
            ))}
            <p className="self-end text-small text-muted">Only you see this.</p>
          </Card>
        )}
        <div role="group" aria-label="Show" className="flex gap-2 xl:hidden [&>*]:flex-1">
          <Button
            aria-pressed={side === "edit"}
            className={cn(side === "edit" && "bg-brand-tint")}
            onClick={() => setSide("edit")}
          >
            Edit
          </Button>
          <Button
            aria-pressed={side === "see"}
            className={cn(side === "see" && "bg-brand-tint")}
            onClick={() => setSide("see")}
          >
            How it looks
          </Button>
        </div>
        <div className="grid gap-5 xl:grid-cols-2 xl:items-start">
          <Card className={cn("grid gap-5", side !== "edit" && "max-xl:hidden")}>
            <QuotationEditor content={draft.content} summary={q.summary} onChange={(content) => change({ content })} />
            <section className="grid gap-2">
              <h3 className="font-semibold">Terms and conditions</h3>
              <RichTextEditor
                label="Terms and conditions"
                value={draft.terms}
                onChange={(terms) => change({ terms })}
              />
            </section>
            <section className="grid gap-2">
              <h3 className="font-semibold">Valid until</h3>
              {until ? (
                <div className="flex flex-wrap items-end gap-3">
                  <TextField
                    label="Day"
                    type="date"
                    value={isoDay(until, INDIA)}
                    onChange={(e) =>
                      e.target.value && change({ validUntil: instant(e.target.value, time(until), INDIA) })
                    }
                  />
                  <TextField
                    label="Time (IST)"
                    type="time"
                    value={time(until)}
                    onChange={(e) =>
                      e.target.value && change({ validUntil: instant(isoDay(until, INDIA), e.target.value, INDIA) })
                    }
                  />
                  <Button kind="quiet" onClick={() => change({ validUntil: null })}>
                    Use the usual time
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <p>{hours ? `${plural(hours, "hour")} after you send it` : "The usual time after you send it"}</p>
                  <Button
                    kind="quiet"
                    onClick={() => change({ validUntil: new Date(Date.now() + 3 * 86_400_000).toISOString() })}
                  >
                    Choose another time
                  </Button>
                </div>
              )}
            </section>
          </Card>
          <div
            className={cn(
              "xl:sticky xl:top-4 xl:max-h-[calc(100dvh-2rem)] xl:overflow-y-auto",
              side !== "see" && "max-xl:hidden",
            )}
          >
            <QuotationDocument
              header={q.header}
              footer={q.footer}
              summary={q.summary}
              content={draft.content}
              total={total}
              terms={draft.terms}
            />
          </div>
        </div>
      </div>
      <ConfirmDialog
        open={asking}
        onClose={() => {
          setAsking(false);
          setFound(null);
        }}
        title={found === null ? "Send this quotation?" : "Vendor details found"}
        action={found === null ? "Send quotation" : "Send anyway"}
        danger={found !== null}
        busy={send.isPending}
        onConfirm={() => send.mutate()}
      >
        {found === null ? (
          <p>
            The traveller gets an SMS and can accept it for {money(total)}. You cannot change this version after it is
            sent.
          </p>
        ) : (
          <>
            <p>The text contains something that points to a vendor:</p>
            <p className="rounded-control bg-danger-tint px-3 py-2 font-semibold text-danger">{found}</p>
            <p>
              The traveller should not learn who the vendor is. Go back and take it out, unless you are sure it is
              harmless.
            </p>
          </>
        )}
      </ConfirmDialog>
    </>
  );
}

/** The quotation is on its way: a full page, because it is one of the big three moments. */
export function QuotationSent({ id }: { id: string }) {
  return (
    <Loaded query={useFinalQuotation(id)}>
      {(q) => (
        <div className="mx-auto grid max-w-lg gap-5 py-10 text-center">
          <h1 className="display text-h1">Quotation sent</h1>
          <p className="text-lead">
            Version {q.version} for {money(q.total)} is with the traveller
            {q.validUntil && `, valid until ${dateTime(q.validUntil)}`}.
          </p>
          <p className="text-muted">You will be told when they answer.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <ButtonLink href={`/admin/requests/${id}`}>Open request</ButtonLink>
            <ButtonLink kind="primary" href="/admin">
              Back to Today
            </ButtonLink>
          </div>
        </div>
      )}
    </Loaded>
  );
}
