"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { ChoiceTiles } from "@/components/ui/choice-tile";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { TextArea, TextField } from "@/components/ui/field";
import { EmptyState } from "@/components/ui/states";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Dto } from "@/lib/api/types";
import { instant, isoDay, time, zoneName } from "@/lib/format";
import { ItineraryList, KINDS, type ItineraryItem } from "./itinerary-list";

type Input = Dto<"CreateItineraryItemDto">;

/** The vendor and the admin build the plan; every change reaches the chat at once. */
export function ItineraryEditor({
  area,
  bookingId,
  items,
  timezone,
  startsOn,
  editable,
  primary,
}: {
  area: "vendor" | "admin";
  bookingId: string;
  items: ItineraryItem[];
  timezone: string;
  startsOn: string;
  editable: boolean;
  primary: boolean;
}) {
  const [editing, setEditing] = useState<ItineraryItem | "new" | null>(null);
  const [removing, setRemoving] = useState<ItineraryItem | null>(null);
  const refresh = [[`${area}-bookings`], ["chat"]];
  const remove = useAction(
    (itemId: string) =>
      take(
        area === "vendor"
          ? api.DELETE("/api/v1/vendor/bookings/{id}/itinerary-items/{itemId}", {
              params: { path: { id: bookingId, itemId } },
            })
          : api.DELETE("/api/v1/admin/bookings/{id}/itinerary-items/{itemId}", {
              params: { path: { id: bookingId, itemId } },
            }),
      ),
    { refresh, done: "Removed from the itinerary", onDone: () => setRemoving(null) },
  );
  return (
    <Card>
      <CardTitle
        aside={
          editable && (
            <Button kind={primary ? "primary" : "secondary"} onClick={() => setEditing("new")}>
              Add to itinerary
            </Button>
          )
        }
      >
        Itinerary
      </CardTitle>
      {items.length ? (
        <ItineraryList
          items={items}
          timezone={timezone}
          actions={
            editable
              ? (i) => (
                  <div className="-my-2 flex">
                    <Button kind="quiet" onClick={() => setEditing(i)} aria-label={`Edit: ${i.title}`}>
                      Edit
                    </Button>
                    <Button kind="quiet" onClick={() => setRemoving(i)} aria-label={`Remove: ${i.title}`}>
                      Remove
                    </Button>
                  </div>
                )
              : undefined
          }
        />
      ) : (
        <EmptyState>
          Nothing planned yet. Add transfers, stays and activities with their times, and everyone on the trip sees them
          in the chat.
        </EmptyState>
      )}
      {editing && (
        <Dialog
          open
          onClose={() => setEditing(null)}
          title={editing === "new" ? "Add to itinerary" : "Change this part"}
        >
          <ItemForm
            area={area}
            bookingId={bookingId}
            item={editing === "new" ? null : editing}
            timezone={timezone}
            startsOn={startsOn}
            refresh={refresh}
            onDone={() => setEditing(null)}
          />
        </Dialog>
      )}
      {removing && (
        <ConfirmDialog
          open
          danger
          onClose={() => setRemoving(null)}
          title="Remove this part?"
          action="Remove"
          busy={remove.isPending}
          onConfirm={() => remove.mutate(removing.id)}
        >
          <p>“{removing.title}” disappears from the itinerary for everyone on this trip.</p>
        </ConfirmDialog>
      )}
    </Card>
  );
}

function ItemForm({
  area,
  bookingId,
  item,
  timezone,
  startsOn,
  refresh,
  onDone,
}: {
  area: "vendor" | "admin";
  bookingId: string;
  item: ItineraryItem | null;
  timezone: string;
  startsOn: string;
  refresh: string[][];
  onDone: () => void;
}) {
  const [kind, setKind] = useState<ItineraryItem["kind"]>(item?.kind ?? "transfer");
  const [title, setTitle] = useState(item?.title ?? "");
  const [details, setDetails] = useState(item?.details ?? "");
  const [day, setDay] = useState(isoDay(item?.startsAt ?? startsOn, timezone));
  const [from, setFrom] = useState(item ? time(item.startsAt, timezone) : "");
  const [to, setTo] = useState(item?.endsAt ? time(item.endsAt, timezone) : "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useAction(
    (body: Input) => {
      const path = { id: bookingId };
      if (item) {
        const withItem = { path: { ...path, itemId: item.id } };
        return area === "vendor"
          ? take<unknown>(
              api.PATCH("/api/v1/vendor/bookings/{id}/itinerary-items/{itemId}", { params: withItem, body }),
            )
          : take<unknown>(
              api.PATCH("/api/v1/admin/bookings/{id}/itinerary-items/{itemId}", { params: withItem, body }),
            );
      }
      return area === "vendor"
        ? take<unknown>(api.POST("/api/v1/vendor/bookings/{id}/itinerary-items", { params: { path }, body }))
        : take<unknown>(api.POST("/api/v1/admin/bookings/{id}/itinerary-items", { params: { path }, body }));
    },
    {
      refresh,
      done: item ? "Itinerary changed" : "Added to the itinerary",
      onDone,
      onError: (e) => {
        setErrors(e.fields);
        return Object.keys(e.fields).length > 0;
      },
    },
  );
  const submit = () => {
    const found: Record<string, string> = {};
    if (!title.trim()) found.title = "Write what happens.";
    if (!day) found.startsAt = "Choose a day.";
    else if (!from) found.startsAt = "Choose a start time.";
    setErrors(found);
    if (Object.keys(found).length) return;
    const startsAt = instant(day, from, timezone);
    // An end earlier than the start is the next morning.
    const end = to ? new Date(instant(day, to, timezone)) : null;
    if (end && end.toISOString() <= startsAt) end.setTime(end.getTime() + 86_400_000);
    save.mutate({ kind, title, details, startsAt, ...(end && { endsAt: end.toISOString() }) });
  };
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <ChoiceTiles
        legend="What is it?"
        showLegend
        className="grid-cols-2"
        value={kind}
        onChange={setKind}
        choices={Object.entries(KINDS).map(([value, name]) => ({ value: value as ItineraryItem["kind"], title: name }))}
      />
      <TextField
        label="Title"
        hint="For example: Bus pickup, hotel lobby"
        value={title}
        maxLength={120}
        error={errors.title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <TextField label="Day" type="date" value={day} error={errors.startsAt} onChange={(e) => setDay(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label={`Starts (${zoneName(timezone)})`}
          type="time"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <TextField
          label="Ends (optional)"
          type="time"
          value={to}
          error={errors.endsAt}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>
      <TextArea
        label="Details (optional)"
        hint="Bus number, driver, what to bring"
        rows={3}
        maxLength={1000}
        value={details}
        error={errors.details}
        onChange={(e) => setDetails(e.target.value)}
      />
      <div className="flex gap-3 [&>*]:flex-1">
        <Button onClick={onDone}>Go back</Button>
        <Button type="submit" kind="primary" busy={save.isPending}>
          {item ? "Save changes" : "Add to itinerary"}
        </Button>
      </div>
    </form>
  );
}
