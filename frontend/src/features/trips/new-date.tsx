"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/shell";
import { Button, Why } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Loaded } from "@/components/ui/states";
import { DeparturePicker } from "@/features/calendar/departure-picker";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import { dateTime, day, instant, time as clock } from "@/lib/format";
import { useTrip } from "./data";
import type { UserTrip } from "./status";
import { useOnlyWhen } from "./trip-page";

/** U8 */
export const NewDate = ({ id }: { id: string }) => <Loaded query={useTrip(id)}>{(t) => <Choose t={t} />}</Loaded>;

function Choose({ t }: { t: UserTrip }) {
  const router = useRouter();
  const place = t.destination!;
  const [date, setDate] = useState("");
  const [time, setTime] = useState(t.departAt ? clock(t.departAt, place.timezone) : "");
  const [asking, setAsking] = useState(false);
  const home = `/trips/${t.id}`;
  useOnlyWhen(t.status === "date_change_requested", home);
  const at = date && time ? instant(date, time, place.timezone) : null;
  const confirm = useAction(
    () =>
      take(
        api.POST("/api/v1/me/trip-requests/{id}/date-change/confirm", {
          params: { path: { id: t.id } },
          body: { departAt: at! },
        }),
      ),
    {
      refresh: [["trips"], ["availability"]],
      done: "New date confirmed",
      onDone: () => router.replace(home),
      onError: () => setAsking(false),
    },
  );
  return (
    <div className="mx-auto max-w-[560px]">
      <PageHeader
        back={<BackLink href={home}>{place.name}</BackLink>}
        title="Choose a new date"
        note={t.departAt ? `You asked for ${dateTime(t.departAt, place.timezone)}.` : undefined}
      />
      <div className="grid gap-6">
        {t.dateChange && (
          <Card className="grid gap-2">
            <h2 className="font-semibold">Message from us</h2>
            <p className="whitespace-pre-line">{t.dateChange.note}</p>
            {t.dateChange.proposedDates.length > 0 && (
              <div className="grid gap-2">
                <p className="text-muted">These dates would work:</p>
                <div className="flex flex-wrap gap-2">
                  {t.dateChange.proposedDates.map((d) => (
                    <Button
                      key={d}
                      aria-pressed={d === date}
                      className={d === date ? "bg-brand-tint" : undefined}
                      onClick={() => setDate(d)}
                    >
                      {day(d)}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </Card>
        )}
        <DeparturePicker
          key={date.slice(0, 7)}
          destination={place}
          date={date}
          time={time}
          onDate={setDate}
          onTime={setTime}
        />
        <div className="grid gap-2">
          <Why show={!at}>{date ? "Choose a time to continue." : "Choose a date to continue."}</Why>
          <Button kind="primary" wide disabled={!at} onClick={() => setAsking(true)}>
            Confirm new date
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title="Confirm this date?"
        action="Confirm new date"
        busy={confirm.isPending}
        onConfirm={() => confirm.mutate()}
      >
        <p>
          Your trip to {place.name} moves to {at && dateTime(at, place.timezone)}, and we go on with your quotation.
        </p>
      </ConfirmDialog>
    </div>
  );
}
