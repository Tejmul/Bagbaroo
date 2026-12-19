"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/shell";
import { ActionBanner } from "@/components/ui/action-banner";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { RouteLine } from "@/components/ui/route-line";
import { Loaded } from "@/components/ui/states";
import { ItineraryList } from "@/features/itinerary/itinerary-list";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import { dateTime, money, phone } from "@/lib/format";
import { useMyBooking, useTrip } from "./data";
import { tripRoute, tripStatus, type UserTrip } from "./status";
import { TripFacts } from "./trip-facts";

/** U7. The banner at the top changes with the status and always holds the one next action. */
export function TripPage({ id }: { id: string }) {
  return <Loaded query={useTrip(id)}>{(t) => <Trip t={t} />}</Loaded>;
}

function banner(t: UserTrip, chatId: string | null): { title: string; text?: ReactNode; action?: ReactNode } {
  const open = (href: string, label: string) => (
    <ButtonLink kind="primary" href={href}>
      {label}
    </ButtonLink>
  );
  const chat = chatId ? <ButtonLink href={`/messages/${chatId}`}>Open chat</ButtonLink> : undefined;
  const again = (
    <ButtonLink href={t.destination ? `/plan/start?destination=${t.destination.id}` : "/plan/1"}>
      Plan it again
    </ButtonLink>
  );
  if (t.booking)
    switch (t.booking.status) {
      case "awaiting_payment":
        return {
          title: "You accepted the quotation",
          text: "We will contact you about payment. Your trip is confirmed as soon as we receive it.",
        };
      case "confirmed":
        return {
          title: "Your trip is confirmed",
          text: "Everyone who looks after your trip is in the chat.",
          action: chat,
        };
      case "in_progress":
        return { title: "Have a good trip", text: "If anything comes up, write in the chat.", action: chat };
      case "completed":
        return { title: "This trip is finished", text: "Thank you for travelling with us.", action: chat };
      case "cancelled":
        return { title: "This trip was cancelled", action: again };
    }
  switch (t.status) {
    case "draft":
      return {
        title: "You have not sent this request yet",
        text: "Everything so far is saved.",
        action: open(`/plan/${t.wizardStep}?trip=${t.id}`, "Continue"),
      };
    case "date_change_requested":
      return {
        title: "We need a different date",
        text: t.dateChange?.note,
        action: open(`/trips/${t.id}/new-date`, "Choose a new date"),
      };
    case "quotation_sent":
      return {
        title: "Your quotation is ready",
        text: t.quotation && `${money(t.quotation.total)} in total`,
        action: open(`/trips/${t.id}/quotation`, "View quotation"),
      };
    case "changes_requested":
      return {
        title: "We are changing your quotation",
        text: "You will get an SMS when the new one is ready. You can close this page.",
      };
    case "declined":
      return { title: "You declined the quotation", action: again };
    case "expired":
      return {
        title: "The quotation has expired",
        text: "Prices change, so a quotation is valid for a limited time. We can send you a new one, or you can start again.",
        action: again,
      };
    case "cancelled":
      return { title: "This request was cancelled", action: again };
    default:
      return {
        title: "We are preparing your quotation",
        text: "You will get an SMS when it is ready. You can close this page.",
      };
  }
}

function Trip({ t }: { t: UserTrip }) {
  const router = useRouter();
  const booking = useMyBooking(t.booking?.id);
  const [cancelling, setCancelling] = useState(false);
  const cancel = useAction(
    () => take(api.POST("/api/v1/me/trip-requests/{id}/cancel", { params: { path: { id: t.id } } })),
    {
      refresh: t.status === "draft" ? [] : [["trips"]],
      done: t.status === "draft" ? "Draft deleted" : "Request cancelled",
      onDone: () => (t.status === "draft" ? router.replace("/trips") : setCancelling(false)),
    },
  );
  const { title, text, action } = banner(t, booking.data?.chatId ?? null);
  const zone = t.destination?.timezone;
  const canCancel = !t.booking && !["declined", "cancelled", "accepted"].includes(t.status);
  const draft = t.status === "draft";
  return (
    <>
      <PageHeader back={<BackLink href="/trips">My trips</BackLink>} title={t.destination?.name ?? "Your trip"}>
        <span className="font-mono text-small text-muted">{t.reference}</span>
      </PageHeader>
      <div className="grid gap-4">
        <ActionBanner {...tripStatus(t)} title={title} action={action}>
          {text}
        </ActionBanner>
        {!draft && (
          <Card>
            <RouteLine {...tripRoute(t)} />
          </Card>
        )}
        {!!booking.data?.itinerary.length && (
          <Card>
            <CardTitle>Itinerary</CardTitle>
            <ItineraryList items={booking.data.itinerary} timezone={booking.data.timezone} />
          </Card>
        )}
        <Card>
          <CardTitle>Trip details</CardTitle>
          <TripFacts trip={t} timezone={zone} />
        </Card>
        {t.quotation && t.status !== "quotation_sent" && (
          <Card>
            <CardTitle aside={<ButtonLink href={`/trips/${t.id}/quotation`}>View quotation</ButtonLink>}>
              Quotation
            </CardTitle>
            <p>
              Version {t.quotation.version}, <span className="tabular font-semibold">{money(t.quotation.total)}</span>
              {t.quotation.status === "expired" && t.quotation.validUntil && (
                <span className="text-muted">, was valid until {dateTime(t.quotation.validUntil)}</span>
              )}
            </p>
          </Card>
        )}
        {t.travellers.length > 0 && (
          <Fold title="Travellers" count={t.travellers.length}>
            <ul className="divide-y divide-line">
              {t.travellers.map((p) => (
                <li key={p.id} className="flex flex-wrap justify-between gap-x-4 py-2">
                  <span>
                    {p.fullName}, {p.age}
                    {p.isLead && <span className="text-muted"> (main traveller)</span>}
                  </span>
                  {p.phone && <span className="tabular text-muted">{phone(p.phone)}</span>}
                </li>
              ))}
            </ul>
          </Fold>
        )}
        {t.planType && (
          <Fold title={t.planType === "basic" ? "Your plan: Basic plan" : "Your plan: Make it your own"}>
            {t.specificationMessage && <p className="whitespace-pre-line break-words">{t.specificationMessage}</p>}
            {t.package && <p className="text-muted">{t.package.places.join(" · ")}</p>}
            {t.basicPrice && <p>{money(t.basicPrice)} when you sent the request</p>}
          </Fold>
        )}
        {canCancel && (
          <Button kind="danger" className="justify-self-start max-md:w-full" onClick={() => setCancelling(true)}>
            {draft ? "Delete draft" : "Cancel request"}
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={cancelling}
        danger
        onClose={() => setCancelling(false)}
        title={draft ? "Delete this draft?" : "Cancel this request?"}
        action={draft ? "Delete draft" : "Cancel request"}
        busy={cancel.isPending}
        onConfirm={() => cancel.mutate()}
      >
        <p>
          {draft
            ? "What you have filled in is deleted."
            : "We stop working on it. To go after all, you would send a new request."}
        </p>
      </ConfirmDialog>
    </>
  );
}

function Fold({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <details className="group rounded-card border border-line bg-surface">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-4 font-semibold md:px-5 [&::-webkit-details-marker]:hidden">
        {title}
        <span className="text-small text-brand">
          {count !== undefined && <span className="tabular mr-2 text-muted">{count}</span>}
          <span className="group-open:hidden">Show</span>
          <span className="hidden group-open:inline">Hide</span>
        </span>
      </summary>
      <div className="grid gap-1 border-t border-line px-4 py-3 md:px-5">{children}</div>
    </details>
  );
}

/** Sends someone who opens an old link to where the trip is now. */
export function useOnlyWhen(ok: boolean, elsewhere: string) {
  const router = useRouter();
  useEffect(() => {
    if (!ok) router.replace(elsewhere);
  }, [ok, elsewhere, router]);
}
