"use client";

import { useState } from "react";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/shell";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardTitle, Facts } from "@/components/ui/card";
import { ChoiceTiles } from "@/components/ui/choice-tile";
import { DataTable } from "@/components/ui/data-table";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, TextArea } from "@/components/ui/field";
import { FilterChips } from "@/components/ui/filter-chips";
import { ShowMore } from "@/components/ui/more";
import { EmptyState, Loaded, RowsSkeleton } from "@/components/ui/states";
import { StatusChip } from "@/components/ui/status-chip";
import { ItineraryEditor } from "@/features/itinerary/itinerary-editor";
import { RupeeInput } from "@/features/quotation/quotation-editor";
import { adminStateWords, bookingChip, type BookingStatus } from "@/features/trips/status";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Dto } from "@/lib/api/types";
import { dateRange, dateTime, money, phone, plural, rupees } from "@/lib/format";
import { useAdminBooking, useAdminBookings } from "./data";
import { PickVendors } from "./pick";

type Booking = Dto<"AdminBookingDto">;
const PAYMENT: Record<Booking["paymentStatus"], string> = {
  unpaid: "Not paid",
  advance: "Advance paid",
  paid: "Paid in full",
};
const STATES = (["awaiting_payment", "confirmed", "in_progress", "completed", "cancelled"] as BookingStatus[]).map(
  (key) => ({ key, words: adminStateWords("accepted", key) }),
);
const refresh = [["admin-bookings"], ["admin-trips"], ["chats"]];
const path = (id: string) => ({ params: { path: { id } } });

/** A6 */
export function AdminBookings() {
  const [status, setStatus] = useState<BookingStatus>();
  const bookings = useAdminBookings({ status });
  return (
    <>
      <PageHeader title="Bookings" />
      <div className="grid gap-4">
        <FilterChips label="Status" options={STATES} value={status} onChange={setStatus} />
        <Loaded query={bookings} skeleton={<RowsSkeleton />}>
          {({ pages }) => {
            const rows = pages.flatMap((p) => p.items);
            if (!rows.length)
              return (
                <EmptyState>
                  {status
                    ? "No booking in this state."
                    : "No bookings yet. A booking appears when a traveller accepts a quotation."}
                </EmptyState>
              );
            return (
              <>
                <DataTable
                  caption="Bookings"
                  rows={rows}
                  rowKey={(b) => b.id}
                  columns={[
                    { head: "Reference", cell: (b) => <span className="font-mono">{b.reference}</span> },
                    { head: "Destination", main: true, cell: (b) => b.destination },
                    { head: "Traveller", cell: (b) => b.user.name },
                    { head: "Vendor", cell: (b) => b.vendor?.companyName ?? "None yet" },
                    { head: "Dates", cell: (b) => dateRange(b.departAt, b.nights, b.timezone) },
                    { head: "Payment", cell: (b) => PAYMENT[b.paymentStatus] },
                    { head: "Total", right: true, cell: (b) => money(b.amount) },
                    { head: "Status", cell: (b) => <StatusChip chip={bookingChip(b.status, true)} /> },
                  ]}
                  action={(b) => (
                    <ButtonLink
                      href={`/admin/bookings/${b.id}`}
                      className="min-h-9 whitespace-nowrap px-3 text-small pointer-coarse:min-h-11 max-md:min-h-11"
                      aria-label={`Open ${b.reference}`}
                    >
                      {b.status === "awaiting_payment" ? "Record payment" : "Open"}
                    </ButtonLink>
                  )}
                />
                <ShowMore query={bookings} />
              </>
            );
          }}
        </Loaded>
      </div>
    </>
  );
}

/** A7 */
export const AdminBookingPage = ({ id }: { id: string }) => (
  <Loaded query={useAdminBooking(id)}>{(b) => <BookingView b={b} />}</Loaded>
);

function BookingView({ b }: { b: Booking }) {
  const [dialog, setDialog] = useState<"pay" | "vendor" | "cancel" | null>(null);
  const [reason, setReason] = useState("");
  const close = () => setDialog(null);
  const cancel = useAction(
    () => take(api.POST("/api/v1/admin/bookings/{id}/cancel", { ...path(b.id), body: { reason: reason.trim() } })),
    { refresh, done: "Booking cancelled", onDone: close },
  );
  const paid = b.payments.reduce((n, p) => n + p.amount.amount, 0);
  const due = b.amount.amount - paid;
  const live = b.status !== "cancelled" && b.status !== "completed";
  return (
    <>
      <PageHeader
        back={<BackLink href="/admin/bookings">Bookings</BackLink>}
        title={b.destination}
        note={<span className="font-mono">{b.reference}</span>}
      >
        <StatusChip chip={bookingChip(b.status, true)} />
        {b.chatId && <ButtonLink href={`/admin/messages/${b.chatId}`}>Open chat</ButtonLink>}
        {due > 0 && b.status !== "cancelled" && (
          <Button kind="primary" onClick={() => setDialog("pay")}>
            Mark payment received
          </Button>
        )}
      </PageHeader>
      <div className="grid gap-5">
        <div className="grid gap-5 lg:grid-cols-3 lg:items-start">
          <Card>
            <CardTitle
              aside={
                <ButtonLink kind="quiet" href={`/admin/requests/${b.requestId}`}>
                  Open request
                </ButtonLink>
              }
            >
              Trip
            </CardTitle>
            <Facts
              className="sm:grid-cols-1"
              items={[
                ["Status", adminStateWords("accepted", b.status)],
                ["Starts", dateTime(b.departAt, b.timezone)],
                ["Nights", plural(b.nights, "night")],
                ["Reason for cancelling", b.cancelledReason],
              ]}
            />
          </Card>
          <Card>
            <CardTitle
              aside={
                <ButtonLink kind="quiet" href={`/admin/users/${b.user.id}`}>
                  Open profile
                </ButtonLink>
              }
            >
              Traveller
            </CardTitle>
            <Facts
              className="sm:grid-cols-1"
              items={[
                ["Name", b.user.name],
                ["Phone", phone(b.user.phone)],
              ]}
            />
            <ul className="mt-3 border-t border-line pt-3 text-small">
              {b.travellers.map((t) => (
                <li key={t.id} className="py-0.5">
                  {t.fullName}, {t.age}, {t.gender}
                  {t.phone && <span className="tabular text-muted"> · {phone(t.phone)}</span>}
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardTitle
              aside={
                live && (
                  <Button kind="quiet" onClick={() => setDialog("vendor")}>
                    {b.vendor ? "Change vendor" : "Choose vendor"}
                  </Button>
                )
              }
            >
              Vendor
            </CardTitle>
            {b.vendor ? (
              <Facts
                className="sm:grid-cols-1"
                items={[
                  ["Company", b.vendor.companyName],
                  ["Contact", b.vendor.contactPerson],
                  ["Phone", phone(b.vendor.contactPhone)],
                  ["Email", b.vendor.email],
                  ["Vendor's total", b.vendorTotal && money(b.vendorTotal)],
                ]}
              />
            ) : (
              <p className="text-muted">You wrote this quotation yourself. Choose who runs the trip.</p>
            )}
          </Card>
        </div>
        <Card>
          <CardTitle aside={<span>{PAYMENT[b.paymentStatus]}</span>}>Payment</CardTitle>
          <div className="flex flex-wrap gap-x-12 gap-y-3">
            {[
              ["Total", b.amount.amount],
              ["Received", paid],
              ["Still due", due],
            ].map(([label, amount]) => (
              <div key={label}>
                <p className="text-small text-muted">{label}</p>
                <p className="price text-h3">{rupees(Number(amount))}</p>
              </div>
            ))}
          </div>
          {b.payments.length > 0 && (
            <ul className="mt-4 divide-y divide-line border-t border-line text-small">
              {b.payments.map((p) => (
                <li key={p.id} className="flex flex-wrap justify-between gap-x-6 py-2">
                  <span>
                    {dateTime(p.recordedAt)}
                    {p.note && <span className="text-muted"> · {p.note}</span>}
                  </span>
                  <span className="tabular font-semibold">{money(p.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <ItineraryEditor
          area="admin"
          bookingId={b.id}
          items={b.itinerary}
          timezone={b.timezone}
          startsOn={b.departAt}
          editable={b.status === "confirmed" || b.status === "in_progress"}
          primary={false}
        />
        {live && (
          <Button kind="danger" className="justify-self-start" onClick={() => setDialog("cancel")}>
            Cancel booking
          </Button>
        )}
      </div>
      {dialog === "pay" && <Pay b={b} due={due} onClose={close} />}
      {dialog === "vendor" && <ChangeVendor b={b} onClose={close} />}
      <ConfirmDialog
        open={dialog === "cancel"}
        danger
        onClose={close}
        title="Cancel this booking?"
        action="Cancel booking"
        busy={cancel.isPending}
        disabled={!reason.trim()}
        onConfirm={() => cancel.mutate()}
      >
        <p>
          The traveller and the vendor are told, and the chat is closed. Money you have received is not returned by
          itself.
        </p>
        <TextArea label="Reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </ConfirmDialog>
    </>
  );
}

function Pay({ b, due, onClose }: { b: Booking; due: number; onClose: () => void }) {
  const [kind, setKind] = useState<"full" | "advance">("full");
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const sum = kind === "full" ? due : amount;
  const pay = useAction(
    () =>
      take(
        api.POST("/api/v1/admin/bookings/{id}/payments", {
          ...path(b.id),
          body: { amount: sum, kind, note: note.trim() },
        }),
      ),
    {
      refresh,
      done:
        b.status === "awaiting_payment"
          ? "Payment recorded. The trip is confirmed and the chat is open."
          : "Payment recorded",
      onDone: onClose,
      onError: (e) => {
        setError(e.fields.amount ?? "");
        return !!e.fields.amount;
      },
    },
  );
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title="Mark payment received"
      action="Mark payment received"
      busy={pay.isPending}
      disabled={!sum}
      onConfirm={() => pay.mutate()}
    >
      <ChoiceTiles
        legend="How much did you receive?"
        value={kind}
        onChange={setKind}
        choices={[
          { value: "full", title: `Everything that is due: ${rupees(due)}` },
          { value: "advance", title: "Part of it" },
        ]}
      />
      {kind === "advance" && (
        <Field label="Amount in ₹" error={error}>
          {(a) => (
            <RupeeInput
              {...a}
              value={amount}
              onChange={(v) => {
                setAmount(v);
                setError("");
              }}
            />
          )}
        </Field>
      )}
      <TextArea
        label="Note (optional)"
        hint="For example: bank transfer, reference number"
        rows={2}
        maxLength={300}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <p>
        {b.status === "awaiting_payment"
          ? "The trip becomes confirmed and the chat with the traveller and the vendor opens."
          : "This is added to the payments of this booking."}{" "}
        A payment cannot be removed afterwards.
      </p>
    </ConfirmDialog>
  );
}

function ChangeVendor({ b, onClose }: { b: Booking; onClose: () => void }) {
  const [ids, setIds] = useState<string[]>([]);
  const save = useAction(
    () => take(api.POST("/api/v1/admin/bookings/{id}/vendor", { ...path(b.id), body: { vendorId: ids[0] } })),
    { refresh, done: "Vendor changed", onDone: onClose },
  );
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={b.vendor ? "Change vendor" : "Choose vendor"}
      action={b.vendor ? "Change vendor" : "Choose vendor"}
      busy={save.isPending}
      disabled={!ids.length}
      onConfirm={() => save.mutate()}
    >
      <p>
        {b.vendor
          ? `${b.vendor.companyName} loses access to this trip and its chat. The new vendor takes their place.`
          : "The vendor sees the trip and joins its chat."}
      </p>
      <PickVendors one value={ids} onChange={setIds} without={b.vendor ? [b.vendor.id] : []} />
    </ConfirmDialog>
  );
}
