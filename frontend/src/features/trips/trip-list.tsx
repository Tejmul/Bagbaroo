"use client";

import { PageHeader } from "@/components/layout/shell";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, Loaded, Skeleton } from "@/components/ui/states";
import { StatusChip } from "@/components/ui/status-chip";
import { dateRange, people } from "@/lib/format";
import { useTrips } from "./data";
import { DeleteDraft } from "./delete-draft";
import { tripStatus, type UserTrip } from "./status";

const ACTION: Record<UserTrip["nextAction"], string> = {
  continue: "Continue",
  choose_date: "Choose a new date",
  decide: "View quotation",
  wait: "Open trip",
  none: "Open trip",
};
const where = (t: UserTrip) =>
  ({
    continue: `/plan/${t.wizardStep}?trip=${t.id}`,
    choose_date: `/trips/${t.id}/new-date`,
    decide: `/trips/${t.id}/quotation`,
    wait: `/trips/${t.id}`,
    none: `/trips/${t.id}`,
  })[t.nextAction];

/** U6: one card per trip. Only the first trip that needs the traveller has the orange button. */
export function TripList() {
  const trips = useTrips();
  return (
    <>
      <PageHeader title="My trips">
        {!!trips.data?.items.length && <ButtonLink href="/plan/1">Plan a trip</ButtonLink>}
      </PageHeader>
      <Loaded
        query={trips}
        skeleton={
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
        }
      >
        {({ items }) => {
          if (!items.length)
            return (
              <EmptyState
                action={
                  <ButtonLink kind="primary" href="/plan/1">
                    Plan a trip
                  </ButtonLink>
                }
              >
                You have not planned a trip yet.
              </EmptyState>
            );
          const status = items.map(tripStatus);
          const first = status.findIndex((s) => s.chip === "Your move");
          return (
            <ul className="grid gap-4 md:grid-cols-2">
              {items.map((t, i) => (
                <li key={t.id} className="grid content-between gap-4 rounded-card border border-line bg-surface p-4">
                  <div className="grid justify-items-start gap-1">
                    <div className="flex w-full flex-wrap items-center justify-between gap-2">
                      <StatusChip {...status[i]} />
                      <span className="font-mono text-caption text-muted">{t.reference}</span>
                    </div>
                    <h2 className="display mt-1 text-h3 text-brand">{t.destination?.name ?? "No destination yet"}</h2>
                    {t.departAt && t.nights && <p>{dateRange(t.departAt, t.nights, t.destination?.timezone)}</p>}
                    {t.status !== "draft" && <p className="text-small text-muted">{people(t)}</p>}
                    {t.status === "draft" && <p className="text-small text-muted">Step {t.wizardStep} of 11</p>}
                  </div>
                  <div className="grid gap-2 sm:flex sm:[&>*]:flex-1">
                    <ButtonLink
                      kind={i === first ? "primary" : "secondary"}
                      href={where(t)}
                      aria-label={`${ACTION[t.nextAction]}: ${t.destination?.name ?? t.reference}`}
                    >
                      {ACTION[t.nextAction]}
                    </ButtonLink>
                    {t.status === "draft" && <DeleteDraft trip={t} />}
                  </div>
                </li>
              ))}
            </ul>
          );
        }}
      </Loaded>
    </>
  );
}
