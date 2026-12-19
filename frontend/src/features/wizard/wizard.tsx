"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { ErrorState, Loading, NotFoundState } from "@/components/ui/states";
import { useTrip } from "@/features/trips/data";
import { STEPS, stepPath, type Draft } from "./data";
import { StepDestination, StepScope } from "./steps-place";
import { StepDeparture, StepHotel, StepMeals, StepNights } from "./steps-trip";
import { StepGroup, StepHowMany } from "./steps-people";
import { StepTravellers } from "./step-travellers";
import { StepPlan } from "./step-plan";
import { StepReview } from "./step-review";

const WITH_TRIP: Record<number, (props: { trip: Draft }) => React.ReactNode> = {
  3: StepDeparture,
  4: StepNights,
  5: StepHotel,
  6: StepMeals,
  7: StepGroup,
  8: StepHowMany,
  9: StepTravellers,
  10: StepPlan,
  11: StepReview,
};

/** U4: 11 steps. The trip is a draft on the server from step 2 on, so closing the tab loses nothing. */
export function Wizard({ step }: { step: number }) {
  const search = useSearchParams();
  const router = useRouter();
  const id = search.get("trip") ?? "";
  const query = useTrip(id);
  const trip = query.data;
  const sent = trip && trip.status !== "draft";
  // A later step needs the destination; a request that was sent is no longer edited here.
  const early = !!trip && !trip.destination && step > 2;
  const wasDraft = useRef(false);
  useEffect(() => {
    if (trip?.status === "draft") wasDraft.current = true;
    if (sent) router.replace(wasDraft.current ? `/trips/${trip.id}/sent` : `/trips/${trip.id}`);
    else if (early) router.replace(stepPath(1, trip.id));
    else if (!id && step > 2) router.replace("/plan/1");
  }, [sent, early, trip, id, step, router]);

  if (!(step >= 1 && step <= STEPS)) return <NotFoundState />;
  if (id && query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if ((id && !trip) || sent || early || (!id && step > 2))
    return (
      <div className="mx-auto max-w-[560px] px-4 py-20">
        <Loading />
      </div>
    );
  if (step === 1) return <StepScope trip={trip} scope={search.get("scope")} />;
  if (step === 2) return <StepDestination trip={trip} scope={search.get("scope")} />;
  const Step = WITH_TRIP[step];
  return trip && <Step key={step} trip={trip} />;
}
