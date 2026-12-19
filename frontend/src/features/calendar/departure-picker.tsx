"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ChoiceTiles } from "@/components/ui/choice-tile";
import { TextField } from "@/components/ui/field";
import { ErrorState } from "@/components/ui/states";
import { api, take } from "@/lib/api/client";
import { day, zoneName } from "@/lib/format";
import { MonthCalendar, thisMonth } from "./month-calendar";

const TIMES = [
  { value: "06:00", title: "Early morning", from: 4, to: 8 },
  { value: "09:00", title: "Morning", from: 8, to: 12 },
  { value: "14:00", title: "Afternoon", from: 12, to: 17 },
  { value: "18:00", title: "Evening", from: 17, to: 21 },
  { value: "22:00", title: "Night", from: 21, to: 28 },
];
const partOfDay = (time: string) => {
  const hour = Number(time.slice(0, 2));
  return TIMES.find((t) => (hour >= t.from && hour < t.to) || (hour + 24 >= t.from && hour + 24 < t.to))?.value ?? null;
};

/** A date that is open, then a time of day. Closed and full dates cannot be pressed. */
export function DeparturePicker({
  destination,
  date,
  time,
  onDate,
  onTime,
}: {
  destination: { id: string; name: string; timezone: string };
  date: string;
  time: string;
  onDate: (d: string) => void;
  onTime: (t: string) => void;
}) {
  const [month, setMonth] = useState(date.slice(0, 7) || thisMonth());
  const days = useQuery({
    queryKey: ["availability", destination.id, month],
    queryFn: () =>
      take(
        api.GET("/api/v1/public/destinations/{id}/availability", {
          params: { path: { id: destination.id }, query: { month } },
        }),
      ),
  });
  return (
    <div className="grid gap-6">
      {days.error ? (
        <ErrorState error={days.error} onRetry={() => void days.refetch()} />
      ) : (
        <MonthCalendar
          month={month}
          onMonth={setMonth}
          days={days.data?.days}
          selected={date}
          onPick={onDate}
          legend={<p className="text-small text-muted">Crossed-out dates are not available for {destination.name}.</p>}
        />
      )}
      {date && (
        <div className="grid gap-3">
          <ChoiceTiles
            legend={`What time on ${day(date)}?`}
            showLegend
            className="sm:grid-cols-2"
            value={time ? partOfDay(time) : null}
            onChange={onTime}
            choices={TIMES.map(({ value, title }) => ({ value, title }))}
          />
          {time && (
            <TextField
              label={`Exact time (${destination.name} time, ${zoneName(destination.timezone)})`}
              type="time"
              value={time}
              onChange={(e) => onTime(e.target.value)}
            />
          )}
        </div>
      )}
    </div>
  );
}
