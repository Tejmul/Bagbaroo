"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Facts } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextArea } from "@/components/ui/field";
import { MonthCalendar, thisMonth } from "@/features/calendar/month-calendar";
import { type AdminTrip } from "@/features/trips/status";
import { TripFacts } from "@/features/trips/trip-facts";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import { day, money, phone } from "@/lib/format";
import { useCalendar } from "../data";
import { refresh, OPEN, path } from "./shared";

export function TripTab({ t }: { t: AdminTrip }) {
  const [asking, setAsking] = useState<"date" | "close" | null>(null);
  const [reason, setReason] = useState("");
  const close = useAction(
    () => take(api.POST("/api/v1/admin/trip-requests/{id}/close", { ...path(t.id), body: { reason: reason.trim() } })),
    { refresh, done: "Request closed", onDone: () => setAsking(null) },
  );
  const open = OPEN.includes(t.status);
  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <Card>
        <CardTitle>Trip details</CardTitle>
        <TripFacts
          trip={{ ...t, childAges: t.travellers.filter((p) => p.age < 12).map((p) => p.age) }}
          timezone={t.destination?.timezone}
        />
        {t.planType && (
          <div className="mt-4 border-t border-line pt-4">
            <p className="font-semibold">{t.planType === "basic" ? "Basic plan" : "Make it your own"}</p>
            {t.package && <p className="text-muted">{t.package.title}</p>}
            {t.basicPrice && <p className="tabular">{money(t.basicPrice)} shown to the traveller</p>}
            {t.specificationMessage && (
              <blockquote className="mt-2 whitespace-pre-line break-words border-l-2 border-brand pl-4">
                {t.specificationMessage}
              </blockquote>
            )}
          </div>
        )}
      </Card>
      <div className="grid gap-5">
        <Card>
          <CardTitle
            aside={
              <Link
                href={`/admin/users/${t.user.id}`}
                className="-my-2 inline-flex min-h-11 items-center font-semibold text-brand hover:underline"
              >
                Open profile
              </Link>
            }
          >
            Traveller
          </CardTitle>
          <Facts
            items={[
              ["Name", t.user.displayName || "No name yet"],
              ["Phone", phone(t.user.phone)],
            ]}
          />
          {t.travellers.length > 0 && (
            <ul className="mt-4 divide-y divide-line border-t border-line">
              {t.travellers.map((p) => (
                <li key={p.id} className="flex flex-wrap justify-between gap-x-4 py-2 text-small">
                  <span>
                    {p.fullName}, {p.age}, {p.gender}
                    {p.isLead && <span className="text-muted"> (main traveller)</span>}
                  </span>
                  <span className="tabular text-muted">{p.phone && phone(p.phone)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        {open && (
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => setAsking("date")}>Ask for a new date</Button>
            <Button kind="danger" onClick={() => setAsking("close")}>
              Close request
            </Button>
          </div>
        )}
      </div>
      {asking === "date" && <AskNewDate t={t} onClose={() => setAsking(null)} />}
      <ConfirmDialog
        open={asking === "close"}
        danger
        onClose={() => setAsking(null)}
        title="Close this request?"
        action="Close request"
        busy={close.isPending}
        disabled={!reason.trim()}
        onConfirm={() => close.mutate()}
      >
        <p>The traveller and the vendors are told that this trip does not go ahead. This cannot be undone.</p>
        <TextArea
          label="Reason, for your own records"
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </ConfirmDialog>
    </div>
  );
}

function AskNewDate({ t, onClose }: { t: AdminTrip; onClose: () => void }) {
  const [note, setNote] = useState("");
  const [dates, setDates] = useState<string[]>([]);
  const [month, setMonth] = useState(t.departAt ? t.departAt.slice(0, 7) : thisMonth());
  const days = useCalendar(t.destination!.id, month);
  const ask = useAction(
    () =>
      take(
        api.POST("/api/v1/admin/trip-requests/{id}/date-change", {
          ...path(t.id),
          body: { note: note.trim(), proposedDates: dates },
        }),
      ),
    { refresh, done: "The traveller has been asked for a new date", onDone: onClose },
  );
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title="Ask for a new date"
      action="Ask for a new date"
      busy={ask.isPending}
      disabled={!note.trim()}
      onConfirm={() => ask.mutate()}
    >
      <p>The traveller gets your message by SMS and chooses another date. Quotations wait until then.</p>
      <TextArea
        label="Message to the traveller"
        rows={3}
        maxLength={500}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <div className="grid gap-2">
        <p className="font-semibold">Dates you suggest (optional, up to 10)</p>
        <MonthCalendar
          month={month}
          onMonth={setMonth}
          days={days.data?.days.map((d) => ({ date: d.date, state: d.state, changed: dates.includes(d.date) }))}
          onPick={(d) =>
            setDates(
              dates.includes(d) ? dates.filter((x) => x !== d) : dates.length < 10 ? [...dates, d].sort() : dates,
            )
          }
        />
        {dates.length > 0 && <p className="text-small">{dates.map(day).join(", ")}</p>}
      </div>
    </ConfirmDialog>
  );
}
