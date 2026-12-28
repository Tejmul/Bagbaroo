"use client";

import { Coffee, Moon, Star, Sun } from "lucide-react";
import { useId, useState } from "react";
import { ChoiceTiles } from "@/components/ui/choice-tile";
import { Field, FieldError, inputStyle } from "@/components/ui/field";
import { Stepper } from "@/components/ui/stepper";
import { DeparturePicker } from "@/features/calendar/departure-picker";
import { day, instant, isoDay, time } from "@/lib/format";
import { isCity } from "@/lib/names";
import { useSaveStep, type Draft } from "./data";
import { StepFrame } from "./frame";

const CITIES =
  "Ahmedabad,Amritsar,Bengaluru,Bhopal,Bhubaneswar,Chandigarh,Chennai,Coimbatore,Dehradun,Delhi,Goa,Guwahati,Hyderabad,Indore,Jaipur,Jodhpur,Kochi,Kolkata,Kozhikode,Lucknow,Madurai,Mangaluru,Mumbai,Mysuru,Nagpur,Nashik,Patna,Pune,Raipur,Rajkot,Ranchi,Srinagar,Surat,Thiruvananthapuram,Tiruchirappalli,Udaipur,Vadodara,Varanasi,Vijayawada,Visakhapatnam".split(
    ",",
  );

const NOT_A_CITY = "Enter the name of a city, without numbers or symbols.";

export function StepDeparture({ trip }: { trip: Draft }) {
  const place = trip.destination!;
  const [date, setDate] = useState(trip.departAt ? isoDay(trip.departAt, place.timezone) : "");
  const [at, setAt] = useState(trip.departAt ? time(trip.departAt, place.timezone) : "");
  const [city, setCity] = useState(trip.departureCity ?? "");
  const [cityLeft, setCityLeft] = useState(false);
  const save = useSaveStep(3);
  const cities = useId();
  const missing = !date
    ? "Choose a date to continue."
    : !at
      ? "Choose a time to continue."
      : city.trim().length < 2
        ? "Write the city you leave from to continue."
        : !isCity(city)
          ? NOT_A_CITY
          : "";
  return (
    <StepFrame
      step={3}
      tripId={trip.id}
      title="When does your trip start?"
      hint={`Choose the day and time you want to be in ${place.name}. It is a request: if it does not work, we will ask you for another.`}
      busy={save.busy}
      missing={missing}
      onContinue={() =>
        void save.patch(trip.id, { departAt: instant(date, at, place.timezone), departureCity: city.trim() })
      }
    >
      <div className="grid gap-2">
        <DeparturePicker
          destination={place}
          date={date}
          time={at}
          onDate={(d) => {
            setDate(d);
            save.clear();
          }}
          onTime={(t) => {
            setAt(t);
            save.clear();
          }}
        />
        <FieldError>{save.errors.departAt}</FieldError>
      </div>
      <Field
        label="Which city do you leave from?"
        error={save.errors.departureCity ?? (cityLeft && city.trim() && !isCity(city) ? NOT_A_CITY : undefined)}
      >
        {(a) => (
          <>
            <input
              {...a}
              list={cities}
              value={city}
              maxLength={80}
              autoComplete="address-level2"
              onChange={(e) => {
                setCity(e.target.value);
                setCityLeft(false);
                if (save.errors.departureCity) save.clear();
              }}
              onBlur={() => setCityLeft(true)}
              className={inputStyle}
            />
            <datalist id={cities}>
              {CITIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </>
        )}
      </Field>
    </StepFrame>
  );
}

export function StepNights({ trip }: { trip: Draft }) {
  const [nights, setNights] = useState(trip.nights ?? 5);
  const save = useSaveStep(4);
  const zone = trip.destination!.timezone;
  const end = trip.departAt ? isoDay(new Date(new Date(trip.departAt).getTime() + nights * 86_400_000), zone) : null;
  return (
    <StepFrame
      step={4}
      tripId={trip.id}
      title="How many nights?"
      busy={save.busy}
      onContinue={() => void save.patch(trip.id, { nights })}
    >
      <div className="rounded-card border border-line bg-surface p-4">
        <Stepper label="Nights" value={nights} min={1} max={60} onChange={setNights} noun="nights" />
      </div>
      {trip.departAt && end && (
        <p>
          From {day(isoDay(trip.departAt, zone))} to <span className="font-semibold">{day(end)}</span>.
        </p>
      )}
    </StepFrame>
  );
}

const Stars = ({ n }: { n: number }) => (
  <span className="flex" aria-hidden>
    {Array.from({ length: n }, (_, i) => (
      <Star key={i} className="size-4.5 fill-brand" strokeWidth={0} />
    ))}
  </span>
);
const Category = ({ n }: { n: number }) => (
  <span className="flex items-center gap-3">
    {n}-star <Stars n={n} />
  </span>
);
export function StepHotel({ trip }: { trip: Draft }) {
  const [value, setValue] = useState(trip.starRating);
  const save = useSaveStep(5);
  return (
    <StepFrame
      step={5}
      tripId={trip.id}
      title="Which hotel category?"
      busy={save.busy}
      missing={value ? "" : "Choose a category to continue."}
      onContinue={() => void save.patch(trip.id, { starRating: value as 3 | 4 | 5 })}
    >
      <ChoiceTiles
        legend="Hotel category"
        value={value}
        onChange={setValue}
        choices={[
          { value: 3, title: <Category n={3} />, text: "Comfortable and simple" },
          { value: 4, title: <Category n={4} />, text: "More space and service" },
          { value: 5, title: <Category n={5} />, text: "The best available" },
        ]}
      />
    </StepFrame>
  );
}

export function StepMeals({ trip }: { trip: Draft }) {
  const [value, setValue] = useState(trip.meals);
  const save = useSaveStep(6);
  return (
    <StepFrame
      step={6}
      tripId={trip.id}
      title="Which meals should we include?"
      hint="Choose as many as you like, or none."
      busy={save.busy}
      onContinue={() => void save.patch(trip.id, { meals: value })}
    >
      <ChoiceTiles
        many
        legend="Meals"
        value={value}
        onChange={setValue}
        choices={[
          { value: "breakfast", title: "Breakfast", icon: <Coffee strokeWidth={1.75} aria-hidden /> },
          { value: "lunch", title: "Lunch", icon: <Sun strokeWidth={1.75} aria-hidden /> },
          { value: "dinner", title: "Dinner", icon: <Moon strokeWidth={1.75} aria-hidden /> },
        ]}
      />
      {!value.length && <p className="text-muted">No meals chosen. You can press Continue.</p>}
    </StepFrame>
  );
}
