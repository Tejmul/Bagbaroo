"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/shell";
import { Button, Why } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Checkbox, TextArea } from "@/components/ui/field";
import { Loaded } from "@/components/ui/states";
import { download } from "@/features/files/upload";
import { QuotationDocument } from "@/features/quotation/quotation-document";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Dto } from "@/lib/api/types";
import { dateTime, money, timeLeft } from "@/lib/format";
import { useNow } from "@/lib/use-now";
import { useTripQuotation } from "./data";

type Quotation = Dto<"UserQuotationDto">;
const ANSWERED: Partial<Record<Quotation["status"], string>> = {
  accepted: "You accepted this quotation.",
  declined: "You declined this quotation.",
  changes_requested: "You asked for changes. We will send you a new version.",
  expired: "This quotation has expired.",
};

/** U9: the same document as the PDF, and the three answers. */
export const QuotationPage = ({ id }: { id: string }) => (
  <Loaded query={useTripQuotation(id)}>{(q) => <Decide key={q.version} id={id} q={q} />}</Loaded>
);

function Decide({ id, q }: { id: string; q: Quotation }) {
  const router = useRouter();
  const now = useNow();
  const [read, setRead] = useState(false);
  const [asking, setAsking] = useState<"accept" | "changes" | "decline" | null>(null);
  const [note, setNote] = useState("");
  const path = { params: { path: { id } } };
  const home = `/trips/${id}`;
  const options = { refresh: [["trips"]], onError: () => setAsking(null) };
  const pdf = useAction(() => download(take(api.GET("/api/v1/me/trip-requests/{id}/quotation/pdf", path))));
  const accept = useAction(
    () =>
      take(
        api.POST("/api/v1/me/trip-requests/{id}/quotation/accept", {
          ...path,
          body: { version: q.version, termsAccepted: read },
        }),
      ),
    { ...options, onDone: () => router.replace(`${home}/accepted`) },
  );
  const changes = useAction(
    () =>
      take(
        api.POST("/api/v1/me/trip-requests/{id}/quotation/request-changes", {
          ...path,
          body: { version: q.version, note: note.trim() },
        }),
      ),
    { ...options, done: "We have your message", onDone: () => router.replace(home) },
  );
  const decline = useAction(
    () =>
      take(
        api.POST("/api/v1/me/trip-requests/{id}/quotation/decline", {
          ...path,
          body: { version: q.version, reason: note.trim() || undefined },
        }),
      ),
    { ...options, done: "Quotation declined", onDone: () => router.replace(home) },
  );
  const left = now ? timeLeft(q.validUntil, now) : null;
  const open = q.status === "sent" && (!now || !!left);
  return (
    <div className="mx-auto max-w-[760px]">
      <PageHeader
        back={<BackLink href={home}>Back to my trip</BackLink>}
        title="Quotation"
        note={
          open ? `Valid for ${left ?? "…"}, until ${dateTime(q.validUntil)}` : (ANSWERED[q.status] ?? ANSWERED.expired)
        }
      >
        <span className="text-muted">Version {q.version}</span>
      </PageHeader>
      <div className="grid gap-5">
        <QuotationDocument
          header={q.header}
          footer={q.footer}
          summary={q.summary}
          content={q.content}
          total={q.total}
          terms={q.terms}
        />
        <Button busy={pdf.isPending} onClick={() => pdf.mutate()}>
          <Download strokeWidth={1.75} aria-hidden />
          Download PDF
        </Button>
        {open && (
          <section
            aria-label="Your decision"
            className="grid gap-3 rounded-card border border-line bg-surface p-4 md:p-5"
          >
            <Checkbox
              checked={read}
              onChange={(e) => setRead(e.target.checked)}
              label={
                <>
                  I have read and accept the terms and conditions above and the{" "}
                  <Link
                    href="/cancellation-policy"
                    target="_blank"
                    className="font-semibold text-brand underline underline-offset-2"
                  >
                    cancellation policy
                  </Link>
                </>
              }
            />
            <Why show={!read}>Tick the box to accept the quotation.</Why>
            <Button kind="primary" wide disabled={!read} onClick={() => setAsking("accept")}>
              Accept quotation
            </Button>
            <div className="grid grid-cols-2 gap-3">
              <Button onClick={() => setAsking("changes")}>Ask for changes</Button>
              <Button kind="danger" onClick={() => setAsking("decline")}>
                Decline
              </Button>
            </div>
          </section>
        )}
      </div>
      <ConfirmDialog
        open={asking === "accept"}
        onClose={() => setAsking(null)}
        title="Accept this quotation?"
        action="Accept quotation"
        busy={accept.isPending}
        onConfirm={() => accept.mutate()}
      >
        <p>You accept the trip as described for {money(q.total)}. We then contact you about payment.</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={asking === "changes"}
        onClose={() => setAsking(null)}
        title="What should we change?"
        action="Ask for changes"
        busy={changes.isPending}
        disabled={!note.trim()}
        onConfirm={() => changes.mutate()}
      >
        <TextArea
          label="Your changes"
          hint="We send you a new version of the quotation."
          rows={5}
          maxLength={2000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </ConfirmDialog>
      <ConfirmDialog
        open={asking === "decline"}
        danger
        onClose={() => setAsking(null)}
        title="Decline this quotation?"
        action="Decline"
        busy={decline.isPending}
        onConfirm={() => decline.mutate()}
      >
        <p>This ends the request. If something is not right, you can ask for changes instead.</p>
        <TextArea
          label="Why? (optional)"
          rows={3}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </ConfirmDialog>
    </div>
  );
}
