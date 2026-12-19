"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextArea } from "@/components/ui/field";
import { ErrorState, Loading } from "@/components/ui/states";
import { RichText } from "@/features/quotation/rich-text";
import { api, take } from "@/lib/api/client";
import { cn } from "@/lib/cn";
import { meals, money, plural } from "@/lib/format";
import { note, notesFor, useSaveStep, type Draft } from "./data";
import { StepFrame } from "./frame";

export const usePlanOptions = (id: string) =>
  useQuery({
    queryKey: ["trips", id, "plans"],
    staleTime: 0,
    queryFn: () => take(api.GET("/api/v1/me/trip-requests/{id}/plan-options", { params: { path: { id } } })),
  });

/** The price is worked out by the server from the answers so far. */
export function StepPlan({ trip }: { trip: Draft }) {
  const options = usePlanOptions(trip.id);
  const basic = options.data?.basic;
  const [picked, setPicked] = useState(notesFor(trip.id).plan ?? null);
  const [message, setMessage] = useState(notesFor(trip.id).message ?? "");
  const [inside, setInside] = useState(false);
  const save = useSaveStep(10);
  const plan = options.data && !basic ? "specification" : picked;
  const missing = !options.data
    ? "Working out your price."
    : !plan
      ? "Choose a plan to continue."
      : plan === "specification" && !message.trim()
        ? "Tell us what you would like to continue."
        : "";
  return (
    <StepFrame
      step={10}
      tripId={trip.id}
      title="Choose your plan"
      hint="Nothing is booked or paid yet. Both plans come to you as a quotation first."
      busy={save.busy}
      missing={missing}
      onContinue={() => {
        note(trip.id, { plan: plan!, message: plan === "specification" ? message.trim() : "" });
        void save.patch(trip.id, {});
      }}
    >
      {options.error ? (
        <ErrorState error={options.error} onRetry={() => void options.refetch()} />
      ) : !options.data ? (
        <Loading />
      ) : (
        <div role="radiogroup" aria-label="Plan" className="grid gap-4">
          {basic && (
            <PlanCard
              name="Basic plan"
              chosen={plan === "basic"}
              label="Choose basic plan"
              onChoose={() => setPicked("basic")}
            >
              <p className="text-muted">{basic.package.places.join(" · ")}</p>
              <p>
                {plural(trip.nights ?? 0, "night")} · {trip.starRating}-star · {meals(trip.meals)}
              </p>
              <p className="mt-2">
                <span className="price text-h2">{money(basic.price)}</span>{" "}
                <span className="text-muted">
                  for {plural(trip.adults + trip.children + trip.infants, "person", "people")}
                </span>
              </p>
              <Button kind="quiet" className="-ml-3 justify-self-start" onClick={() => setInside(true)}>
                See what is included
              </Button>
              <Dialog open={inside} onClose={() => setInside(false)} title={basic.package.title}>
                <h3 className="font-semibold">Day by day</h3>
                <RichText doc={basic.package.itinerary} />
                <h3 className="font-semibold">What is included</h3>
                <RichText doc={basic.package.inclusions} />
                <h3 className="font-semibold">What is not included</h3>
                <RichText doc={basic.package.exclusions} />
              </Dialog>
            </PlanCard>
          )}
          <PlanCard
            name="Make it your own"
            chosen={plan === "specification"}
            label="Choose this plan"
            onChoose={() => setPicked("specification")}
          >
            <p className="text-muted">
              Tell us what you want to change or add. We will work out the cost and send you a quotation.
            </p>
            {plan === "specification" && (
              <TextArea
                label="What would you like?"
                hint="Places, pace, food, anything that matters to you"
                rows={5}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="mt-3"
              />
            )}
          </PlanCard>
        </div>
      )}
    </StepFrame>
  );
}

function PlanCard({
  name,
  chosen,
  label,
  onChoose,
  children,
}: {
  name: string;
  chosen: boolean;
  label: string;
  onChoose: () => void;
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        "grid gap-1 rounded-card border p-4",
        chosen ? "border-brand bg-brand-tint ring-1 ring-brand" : "border-line bg-surface",
      )}
    >
      <h2 className="text-h3 font-semibold">{name}</h2>
      {children}
      <label className="focus-within-ring mt-2 flex min-h-12 items-center gap-3 rounded-control border border-brand bg-surface px-4 font-semibold text-brand">
        <input type="radio" name="plan" checked={chosen} onChange={onChoose} className="size-5 accent-brand" />
        {label}
      </label>
    </section>
  );
}
