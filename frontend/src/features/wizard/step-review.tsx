"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Loading } from "@/components/ui/states";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import { dateTime, GROUPS, meals, money, people, phone, plural } from "@/lib/format";
import { forgetNotes, notesFor, stepPath, type Draft } from "./data";
import { StepFrame } from "./frame";
import { usePlanOptions } from "./step-plan";

/** Everything on one page, each part with a way to change it, then one button. */
export function StepReview({ trip }: { trip: Draft }) {
  const router = useRouter();
  const client = useQueryClient();
  const [asking, setAsking] = useState(false);
  const { plan, message } = notesFor(trip.id);
  const price = usePlanOptions(trip.id).data?.basic?.price;
  // The plan is chosen again after the page was closed; only the server knows a sent request.
  useEffect(() => {
    if (!plan) router.replace(stepPath(10, trip.id));
  }, [plan, router, trip.id]);
  const send = useAction(
    () =>
      take(
        api.POST("/api/v1/me/trip-requests/{id}/submit", {
          params: { path: { id: trip.id } },
          body: { planType: plan!, specificationMessage: message || undefined },
        }),
      ),
    {
      onDone: (sent) => {
        // The wizard sees that the request is sent and opens the next page.
        client.setQueryData(["trips", sent.id], sent);
        void client.invalidateQueries({ queryKey: ["trips"], exact: true });
        forgetNotes(trip.id);
      },
      onError: () => setAsking(false),
    },
  );
  if (!plan)
    return (
      <div className="mx-auto max-w-[560px] px-4 py-20">
        <Loading />
      </div>
    );
  return (
    <StepFrame
      step={11}
      tripId={trip.id}
      title="Check your trip"
      hint="You can still change everything."
      action="Send request"
      busy={send.isPending}
      onContinue={() => setAsking(true)}
    >
      <Card className="divide-y divide-line py-0 md:py-0">
        <Part tripId={trip.id} title="Destination" step={2}>
          <p className="display text-h3 text-brand">{trip.destination?.name}</p>
          <p className="text-muted">{trip.destination?.country}</p>
        </Part>
        <Part tripId={trip.id} title="Dates" step={3}>
          <p>{trip.departAt && dateTime(trip.departAt, trip.destination?.timezone)}</p>
          <p className="text-muted">
            {plural(trip.nights ?? 0, "night")}, leaving from {trip.departureCity}
          </p>
        </Part>
        <Part tripId={trip.id} title="Hotel and meals" step={5}>
          <p>
            {trip.starRating}-star · {meals(trip.meals)}
          </p>
        </Part>
        <Part tripId={trip.id} title="Group" step={7}>
          <p>
            {trip.groupType && GROUPS[trip.groupType]} · {people(trip)} · {plural(trip.rooms, "room")}
          </p>
        </Part>
        <Part tripId={trip.id} title="Travellers" step={9}>
          <ul className="grid gap-1">
            {trip.travellers.map((t) => (
              <li key={t.id} className="flex flex-wrap justify-between gap-x-4">
                <span>
                  {t.fullName}, {t.age}
                </span>
                {t.phone && <span className="tabular text-muted">{phone(t.phone)}</span>}
              </li>
            ))}
          </ul>
        </Part>
        <Part tripId={trip.id} title="Plan" step={10}>
          {plan === "basic" ? (
            <p>Basic plan{price && <span className="price block text-h3">{money(price)}</span>}</p>
          ) : (
            <>
              <p>Make it your own</p>
              <p className="whitespace-pre-line break-words text-muted">{message}</p>
            </>
          )}
        </Part>
      </Card>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title="Send this request?"
        action="Send request"
        busy={send.isPending}
        onConfirm={() => send.mutate()}
      >
        <p>
          We start preparing your quotation for {trip.destination?.name}. You cannot change the details after this, but
          you can always ask us to.
        </p>
      </ConfirmDialog>
    </StepFrame>
  );
}

function Part({ tripId, title, step, children }: { tripId: string; title: string; step: number; children: ReactNode }) {
  return (
    <section className="py-3">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-small text-muted">{title}</h2>
        <Link
          href={stepPath(step, tripId)}
          aria-label={`Change: ${title}`}
          className="-my-2 -mr-2 inline-flex min-h-11 items-center rounded-control px-2 font-semibold text-brand hover:bg-brand-tint"
        >
          Change
        </Link>
      </div>
      {children}
    </section>
  );
}
