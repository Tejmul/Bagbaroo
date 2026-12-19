"use client";

import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/shell";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState, Loaded } from "@/components/ui/states";
import { StatusChip } from "@/components/ui/status-chip";
import { ItineraryEditor } from "@/features/itinerary/itinerary-editor";
import { bookingChip } from "@/features/trips/status";
import { TripFacts } from "@/features/trips/trip-facts";
import { dateRange, people } from "@/lib/format";
import { useVendorTrip, useVendorTrips } from "./data";

/** V7 */
export function VendorTripList() {
  return (
    <>
      <PageHeader title="Trips" />
      <Loaded query={useVendorTrips()}>
        {({ items }) =>
          !items.length ? (
            <EmptyState action={<ButtonLink href="/vendor/requests">See requests</ButtonLink>}>
              Trips you run appear here once your quotation is accepted.
            </EmptyState>
          ) : (
            <ul className="grid gap-3">
              {[...items]
                .sort((a, b) => a.departAt.localeCompare(b.departAt))
                .map((b) => (
                  <li
                    key={b.id}
                    className="grid items-center gap-x-6 gap-y-3 rounded-card border border-line bg-surface p-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_auto_auto]"
                  >
                    <div>
                      <h2 className="display text-h3 text-brand">{b.destination}</h2>
                      <p className="font-mono text-small text-muted">{b.reference}</p>
                    </div>
                    <div className="text-small">
                      <p>{dateRange(b.departAt, b.nights, b.timezone)}</p>
                      <p className="text-muted">{people(b)}</p>
                    </div>
                    <StatusChip chip={bookingChip(b.status)} className="justify-self-start" />
                    <ButtonLink
                      href={`/vendor/trips/${b.id}`}
                      aria-label={`Open trip: ${b.destination}, ${b.reference}`}
                    >
                      Open trip
                    </ButtonLink>
                  </li>
                ))}
            </ul>
          )
        }
      </Loaded>
    </>
  );
}

/** V8 */
export function VendorTripPage({ id }: { id: string }) {
  return (
    <Loaded query={useVendorTrip(id)}>
      {(b) => {
        const running = b.status === "confirmed" || b.status === "in_progress";
        return (
          <>
            <PageHeader
              back={<BackLink href="/vendor/trips">Trips</BackLink>}
              title={b.destination}
              note={<span className="font-mono">{b.reference}</span>}
            >
              <StatusChip chip={bookingChip(b.status)} />
              {b.chatId && <ButtonLink href={`/vendor/messages/${b.chatId}`}>Open chat</ButtonLink>}
            </PageHeader>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
              <div className="grid gap-4">
                {b.status === "awaiting_payment" && (
                  <Card className="text-muted">
                    The traveller accepted your quotation. You can add the itinerary as soon as the payment has arrived.
                  </Card>
                )}
                <Card>
                  <CardTitle>Trip details</CardTitle>
                  <TripFacts trip={b} timezone={b.timezone} />
                </Card>
                {b.requestMessage && (
                  <Card>
                    <CardTitle>What the traveller asked for</CardTitle>
                    <p className="whitespace-pre-line break-words">{b.requestMessage}</p>
                  </Card>
                )}
              </div>
              <ItineraryEditor
                area="vendor"
                bookingId={b.id}
                items={b.itinerary}
                timezone={b.timezone}
                startsOn={b.departAt}
                editable={running}
                primary
              />
            </div>
          </>
        );
      }}
    </Loaded>
  );
}
