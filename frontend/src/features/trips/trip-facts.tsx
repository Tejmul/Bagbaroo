import { Facts } from "@/components/ui/card";
import { dateTime, GROUPS, meals, people, plural } from "@/lib/format";
import type { UserTrip } from "./status";

type Trip = Pick<
  UserTrip,
  | "departAt"
  | "nights"
  | "starRating"
  | "meals"
  | "groupType"
  | "adults"
  | "children"
  | "infants"
  | "rooms"
  | "departureCity"
> & { childAges?: number[] };

/** The trip in plain facts, the same list for every role. */
export function TripFacts({ trip, timezone }: { trip: Trip; timezone?: string }) {
  return (
    <Facts
      className="grid-cols-2 gap-x-4"
      items={[
        ["Starts", trip.departAt && dateTime(trip.departAt, timezone)],
        ["Nights", trip.nights && plural(trip.nights, "night")],
        ["Hotel", trip.starRating && `${trip.starRating}-star, ${plural(trip.rooms, "room")}`],
        ["Meals", meals(trip.meals)],
        ["Group", trip.groupType && `${GROUPS[trip.groupType]}: ${people(trip)}`],
        ["Children's ages", trip.childAges?.length ? trip.childAges.join(", ") : null],
        ["Leaving from", trip.departureCity],
      ]}
    />
  );
}
