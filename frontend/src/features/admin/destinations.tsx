"use client";

import { useState } from "react";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/shell";
import { Button, ButtonLink, Why } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChoiceTiles } from "@/components/ui/choice-tile";
import { DataTable } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, SelectField, TextArea, TextField } from "@/components/ui/field";
import { EmptyState, Loaded } from "@/components/ui/states";
import { Stepper } from "@/components/ui/stepper";
import { ImagePicker, type Picture } from "@/features/files/image-picker";
import { MonthCalendar, thisMonth } from "@/features/calendar/month-calendar";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Dto } from "@/lib/api/types";
import { day, plural } from "@/lib/format";
import { useCalendar, useDestination, useDestinations } from "./data";

type Destination = Dto<"AdminDestinationDto">;
const refresh = [["admin-destinations"], ["availability"]];
const small = "min-h-9 whitespace-nowrap px-3 text-small pointer-coarse:min-h-11 max-md:min-h-11";

/** A12 */
export function AdminDestinations() {
  const [editing, setEditing] = useState<Destination | "new" | null>(null);
  return (
    <>
      <PageHeader title="Destinations">
        <Button kind="primary" onClick={() => setEditing("new")}>
          New destination
        </Button>
      </PageHeader>
      <Loaded query={useDestinations()}>
        {({ items }) =>
          items.length ? (
            <DataTable
              caption="Destinations"
              rows={items}
              rowKey={(d) => d.id}
              columns={[
                { head: "Name", main: true, cell: (d) => d.name },
                { head: "Country", cell: (d) => d.country },
                { head: "Kind", cell: (d) => (d.scope === "domestic" ? "Domestic" : "International") },
                { head: "Packages", right: true, cell: (d) => d.packages },
                {
                  head: "Vendors",
                  right: true,
                  cell: (d) => (d.vendors ? d.vendors : <span className="font-semibold text-danger">None</span>),
                },
                { head: "Shown to travellers", cell: (d) => (d.active ? "Yes" : "No") },
              ]}
              action={(d) => (
                <span className="flex justify-end gap-2">
                  <ButtonLink
                    href={`/admin/destinations/${d.id}/calendar`}
                    className={small}
                    aria-label={`Availability of ${d.name}`}
                  >
                    Availability
                  </ButtonLink>
                  <Button kind="quiet" className={small} onClick={() => setEditing(d)} aria-label={`Edit ${d.name}`}>
                    Edit
                  </Button>
                </span>
              )}
            />
          ) : (
            <EmptyState>No destinations yet. Add the first place you plan trips to.</EmptyState>
          )
        }
      </Loaded>
      {editing && (
        <Dialog open onClose={() => setEditing(null)} title={editing === "new" ? "New destination" : editing.name}>
          <DestinationForm d={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
        </Dialog>
      )}
    </>
  );
}

const ZONES = Intl.supportedValuesOf("timeZone");

function DestinationForm({ d, onDone }: { d: Destination | null; onDone: () => void }) {
  const [form, setForm] = useState({
    name: d?.name ?? "",
    country: d?.country ?? "India",
    scope: d?.scope ?? ("domestic" as const),
    timezone: d?.timezone ?? "Asia/Kolkata",
    summary: d?.summary ?? "",
  });
  const [active, setActive] = useState(d?.active ?? true);
  const [pictures, setPictures] = useState<Picture[]>(
    d?.imageFileId ? [{ fileId: d.imageFileId, url: d.imageUrl }] : [],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch });
  const save = useAction(
    async () => {
      const id = d?.id ?? (await take(api.POST("/api/v1/admin/destinations", { body: form }))).id;
      return take(
        api.PATCH("/api/v1/admin/destinations/{id}", {
          params: { path: { id } },
          body: { ...(d && form), active, imageFileId: pictures[0]?.fileId ?? null },
        }),
      );
    },
    {
      refresh,
      done: d ? "Saved" : "Destination added",
      onDone,
      onError: (e) => {
        setErrors(e.fields);
        return Object.keys(e.fields).length > 0;
      },
    },
  );
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <TextField
        label="Name"
        value={form.name}
        maxLength={80}
        error={errors.name}
        onChange={(e) => set({ name: e.target.value })}
      />
      <ChoiceTiles
        legend="Kind of trip"
        showLegend
        className="grid-cols-2"
        value={form.scope}
        onChange={(scope) => set({ scope })}
        choices={[
          { value: "domestic", title: "Domestic" },
          { value: "international", title: "International" },
        ]}
      />
      <TextField
        label="Country"
        value={form.country}
        maxLength={80}
        error={errors.country}
        onChange={(e) => set({ country: e.target.value })}
      />
      <SelectField
        label="Time zone"
        hint="Times on the trip are shown in this zone."
        value={form.timezone}
        error={errors.timezone}
        onChange={(e) => set({ timezone: e.target.value })}
      >
        {(ZONES.includes(form.timezone) ? ZONES : [form.timezone, ...ZONES]).map((z) => (
          <option key={z} value={z}>
            {z.replace(/_/g, " ")}
          </option>
        ))}
      </SelectField>
      <TextArea
        label="Short description"
        rows={3}
        maxLength={1000}
        value={form.summary}
        error={errors.summary}
        onChange={(e) => set({ summary: e.target.value })}
      />
      <ImagePicker label="Photo" value={pictures} onChange={setPictures} />
      <Checkbox label="Show to travellers" checked={active} onChange={(e) => setActive(e.target.checked)} />
      <div className="flex gap-3 [&>*]:flex-1">
        <Button onClick={onDone}>Go back</Button>
        <Button type="submit" kind="primary" busy={save.isPending} disabled={!form.name.trim() || !form.country.trim()}>
          {d ? "Save changes" : "Add destination"}
        </Button>
      </div>
    </form>
  );
}

/** A13 */
export const AvailabilityPage = ({ id }: { id: string }) => (
  <Loaded query={useDestination(id)}>{(d) => <Availability key={d.id} d={d} />}</Loaded>
);

function Availability({ d }: { d: Destination }) {
  const [month, setMonth] = useState(thisMonth());
  const calendar = useCalendar(d.id, month);
  const [limit, setLimit] = useState(d.maxTripsPerStartDate);
  /** Unsaved changes: date → closed. They stay when the month is changed. */
  const [changes, setChanges] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [reason, setReason] = useState("");
  /** A drag or a range with Shift does to every date what it did to the first. */
  const [anchor, setAnchor] = useState<{ date: string; closed: boolean } | null>(null);
  const blocked = new Map(calendar.data?.days.map((x) => [x.date, x.blocked]));

  const put = (dates: string[], closed: boolean) => {
    const next = new Map(changes);
    for (const date of dates) {
      if (!blocked.has(date)) continue;
      if (blocked.get(date) === closed) next.delete(date);
      else next.set(date, closed);
    }
    setChanges(next);
  };
  const between = (a: string, b: string) =>
    [...blocked.keys()].filter((x) => (a < b ? x >= a && x <= b : x >= b && x <= a));
  const pick = (date: string, extend: boolean) => {
    if (extend && anchor) return put(between(anchor.date, date), anchor.closed);
    const closed = !(changes.get(date) ?? blocked.get(date) ?? false);
    setAnchor({ date, closed });
    put([date], closed);
  };
  const save = useAction(
    async () => {
      const path = { params: { path: { id: d.id } } };
      const closing = [...changes].filter(([, c]) => c).map(([date]) => ({ date, reason: reason.trim() || undefined }));
      const opening = [...changes].filter(([, c]) => !c).map(([date]) => date);
      if (changes.size)
        await take(
          api.PUT("/api/v1/admin/destinations/{id}/blocked-dates", {
            ...path,
            body: { block: closing, unblock: opening },
          }),
        );
      if (limit !== d.maxTripsPerStartDate)
        await take(api.PATCH("/api/v1/admin/destinations/{id}", { ...path, body: { maxTripsPerStartDate: limit } }));
    },
    {
      refresh,
      done: "Saved",
      onDone: () => {
        setChanges(new Map());
        setReason("");
      },
    },
  );
  const dirty = changes.size > 0 || limit !== d.maxTripsPerStartDate;
  const closing = [...changes.values()].filter(Boolean).length;
  const reasons = calendar.data?.days.filter((x) => x.blocked && x.reason) ?? [];
  return (
    <>
      <PageHeader back={<BackLink href="/admin/destinations">Destinations</BackLink>} title={`${d.name}: availability`}>
        <Button kind="primary" disabled={!dirty} busy={save.isPending} onClick={() => save.mutate()}>
          Save changes
        </Button>
      </PageHeader>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <Card>
          <Loaded query={calendar}>
            {({ days }) => (
              <MonthCalendar
                editable
                month={month}
                onMonth={setMonth}
                onPick={pick}
                onDrag={(date) => anchor && put(between(anchor.date, date), anchor.closed)}
                days={days.map((x) => {
                  const closed = changes.get(x.date) ?? x.blocked;
                  // A date inside the notice period stays closed whatever the admin sets.
                  const state =
                    closed || (x.state === "closed" && !x.blocked) ? "closed" : x.state === "full" ? "full" : "open";
                  const busy = x.starting > 0 || x.state === "full";
                  return {
                    date: x.date,
                    state,
                    changed: changes.has(x.date),
                    note: busy ? `${x.starting}${limit ? `/${limit}` : ""}` : undefined,
                  };
                })}
                legend={
                  <ul className="flex flex-wrap gap-x-5 gap-y-1 text-small text-muted">
                    <li>White: open</li>
                    <li className="line-through">Grey: closed</li>
                    <li className="text-brand">Blue: full</li>
                    <li>Ringed: not saved yet</li>
                  </ul>
                }
              />
            )}
          </Loaded>
        </Card>
        <div className="grid gap-5">
          <Card className="grid gap-4">
            <p>Press a date to close it or open it again. Drag, or hold Shift, to choose several.</p>
            <Why show={changes.size > 0}>{plural(changes.size, "date")} changed and not saved yet.</Why>
            {closing > 0 && (
              <TextField
                label="Why are these closed? (optional)"
                hint="Only you see this."
                maxLength={200}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            )}
          </Card>
          <Card className="grid gap-3">
            <Checkbox
              label="Limit how many trips start on one date"
              hint="The date closes by itself when that many are confirmed."
              checked={limit !== null}
              onChange={(e) => setLimit(e.target.checked ? 3 : null)}
            />
            {limit !== null && <Stepper label="Trips per date" value={limit} min={1} max={1000} onChange={setLimit} />}
          </Card>
          {reasons.length > 0 && (
            <Card>
              <h2 className="mb-2 font-semibold">Closed this month</h2>
              <ul className="grid gap-1 text-small">
                {reasons.map((x) => (
                  <li key={x.date}>
                    {day(x.date)}: <span className="text-muted">{x.reason}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
