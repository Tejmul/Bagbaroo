"use client";

import { Heart, UserRound, Users, UsersRound } from "lucide-react";
import { useState } from "react";
import { ChoiceTiles } from "@/components/ui/choice-tile";
import { FieldError } from "@/components/ui/field";
import { Stepper } from "@/components/ui/stepper";
import { plural } from "@/lib/format";
import { note, notesFor, useSaveStep, type Draft } from "./data";
import { StepFrame } from "./frame";

export function StepGroup({ trip }: { trip: Draft }) {
  const [value, setValue] = useState(trip.groupType);
  const save = useSaveStep(7);
  const go = () => {
    // A couple is two people unless they have said otherwise.
    const fresh = value === "couple" && trip.groupType !== "couple" ? { adults: 2 } : {};
    return save.patch(trip.id, { groupType: value!, ...fresh });
  };
  return (
    <StepFrame
      step={7}
      tripId={trip.id}
      title="Who is going?"
      busy={save.busy}
      missing={value ? "" : "Choose one to continue."}
      onContinue={() => void go()}
    >
      <ChoiceTiles
        legend="Who is going"
        className="sm:grid-cols-2"
        value={value}
        onChange={setValue}
        choices={[
          { value: "family", title: "Family", icon: <UsersRound strokeWidth={1.75} aria-hidden /> },
          { value: "friends", title: "Friends", icon: <Users strokeWidth={1.75} aria-hidden /> },
          { value: "couple", title: "Couple", icon: <Heart strokeWidth={1.75} aria-hidden /> },
          { value: "solo", title: "Solo", text: "Just me", icon: <UserRound strokeWidth={1.75} aria-hidden /> },
        ]}
      />
    </StepFrame>
  );
}

/** The ages we know: from the travellers already entered, or from this visit. */
export const knownChildAges = (trip: Draft): number[] => {
  const entered = trip.travellers.filter((t) => t.age < 12).map((t) => t.age);
  const total = trip.children + trip.infants;
  const known = notesFor(trip.id).childAges ?? entered;
  return Array.from({ length: total }, (_, i) => known[i] ?? 6);
};

export function StepHowMany({ trip }: { trip: Draft }) {
  const [adults, setAdults] = useState(trip.adults);
  const [ages, setAges] = useState(() => knownChildAges(trip));
  const [rooms, setRooms] = useState(trip.rooms);
  const save = useSaveStep(8);
  const infants = ages.filter((a) => a < 2).length;
  const children = ages.length - infants;

  if (trip.groupType === "solo")
    return (
      <StepFrame
        step={8}
        tripId={trip.id}
        title="How many people?"
        busy={save.busy}
        onContinue={() => void save.patch(trip.id, { adults: 1, children: 0, infants: 0, rooms: 1 })}
      >
        <p className="rounded-card border border-line bg-surface p-4">
          You are travelling alone: <span className="font-semibold">1 adult, 1 room</span>. If someone is joining you,
          go back and choose another answer.
        </p>
      </StepFrame>
    );
  const missing =
    trip.groupType === "couple" && adults < 2
      ? "A couple is at least two adults. Add an adult to continue."
      : adults + ages.length < 2
        ? "A group is at least two people. Add someone, or go back and choose Solo."
        : rooms > adults + children
          ? "There are more rooms than people. Choose fewer rooms to continue."
          : adults + ages.length > 30
            ? "At most 30 people can travel together."
            : "";
  return (
    <StepFrame
      step={8}
      tripId={trip.id}
      title="How many people?"
      busy={save.busy}
      missing={missing}
      onContinue={() => {
        note(trip.id, { childAges: ages });
        void save.patch(trip.id, { adults, children, infants, rooms });
      }}
    >
      <div className="divide-y divide-line rounded-card border border-line bg-surface [&>*]:p-4">
        <Stepper label="Adults" hint="12 years and older" value={adults} min={1} max={30} onChange={setAdults} />
        <Stepper
          label="Children"
          hint="Under 12 years"
          value={ages.length}
          max={20}
          onChange={(n) => setAges(n > ages.length ? [...ages, 6] : ages.slice(0, n))}
        />
        {ages.map((age, i) => (
          <div key={i} className="bg-page">
            <Stepper
              label={`Child ${i + 1}: age`}
              hint={age < 2 ? "Travels free as an infant" : undefined}
              value={age}
              max={11}
              onChange={(a) => setAges(ages.map((x, n) => (n === i ? a : x)))}
              noun="years"
            />
          </div>
        ))}
        <Stepper label="Rooms" value={rooms} min={1} max={30} onChange={setRooms} />
      </div>
      <p className="text-muted">
        {plural(adults + ages.length, "person", "people")} in {plural(rooms, "room")}.
      </p>
      <FieldError>{Object.values(save.errors)[0]}</FieldError>
    </StepFrame>
  );
}
