"use client";

import { CircleCheck } from "lucide-react";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { RouteLine } from "@/components/ui/route-line";
import { Loaded } from "@/components/ui/states";
import { money } from "@/lib/format";
import { useTrip } from "./data";
import { tripRoute } from "./status";

const Page = ({ title, reference, children }: { title: string; reference: string; children: ReactNode }) => (
  <div className="mx-auto grid max-w-[560px] gap-6">
    <div className="grid justify-items-center gap-2 pt-4 text-center">
      <CircleCheck className="size-12 text-success" strokeWidth={1.75} aria-hidden />
      <h1 className="display text-h1">{title}</h1>
      <p className="text-muted">
        Your reference is <span className="font-mono text-ink">{reference}</span>
      </p>
    </div>
    {children}
  </div>
);

/** U5 */
export function RequestSent({ id }: { id: string }) {
  return (
    <Loaded query={useTrip(id)}>
      {(t) => (
        <Page title="Request sent" reference={t.reference}>
          <Card>
            <RouteLine {...tripRoute(t)} />
          </Card>
          <p>
            We are planning your trip{t.destination && ` to ${t.destination.name}`} now. When the quotation is ready you
            get an SMS, and you find it here under My trips. Nothing is booked or paid until you accept it.
          </p>
          <ButtonLink kind="primary" href={`/trips/${t.id}`}>
            View my trip
          </ButtonLink>
        </Page>
      )}
    </Loaded>
  );
}

/** U10 */
export function QuotationAccepted({ id }: { id: string }) {
  return (
    <Loaded query={useTrip(id)}>
      {(t) => (
        <Page title="Quotation accepted" reference={t.booking?.reference ?? t.reference}>
          <Card>
            <RouteLine {...tripRoute(t)} />
          </Card>
          <p>
            We will contact you on your phone number about paying{" "}
            {t.quotation && <span className="tabular font-semibold">{money(t.quotation.total)}</span>}. You pay only us,
            never a trip partner. Once we have your payment the trip is confirmed and your trip chat opens.
          </p>
          <ButtonLink kind="primary" href={`/trips/${t.id}`}>
            Back to my trip
          </ButtonLink>
        </Page>
      )}
    </Loaded>
  );
}
