"use client";

import { type ReactNode } from "react";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/shell";
import { ActionBanner } from "@/components/ui/action-banner";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { RouteLine } from "@/components/ui/route-line";
import { Loaded } from "@/components/ui/states";
import { Tabs, useTab } from "@/components/ui/tabs";
import { adminRoute, adminStatus, type AdminTrip } from "@/features/trips/status";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import { plural } from "@/lib/format";
import { useAdminTrip } from "../data";
import { History } from "../history";
import { FinalTab } from "./final-tab";
import { path, refresh } from "./shared";
import { TripTab } from "./trip-tab";
import { VendorsTab } from "./vendors-tab";

/** A4 */
export function AdminRequestPage({ id }: { id: string }) {
  return <Loaded query={useAdminTrip(id)}>{(t) => <RequestView t={t} />}</Loaded>;
}

function RequestView({ t }: { t: AdminTrip }) {
  const tabs = [
    { key: "trip", label: "Trip" },
    { key: "vendors", label: "Vendor quotations", count: t.vendors.filter((v) => v.quotation).length },
    { key: "final", label: "Final quotation" },
    { key: "history", label: "History" },
  ];
  const tab = useTab(tabs);
  return (
    <>
      <PageHeader
        back={<BackLink href="/admin/requests">Requests</BackLink>}
        title={t.destination?.name ?? "No destination yet"}
        note={<span className="font-mono">{t.reference}</span>}
      />
      <div className="grid gap-5">
        <NextStep t={t} />
        <Card>
          <RouteLine {...adminRoute(t)} />
        </Card>
        <Tabs label="Request" tabs={tabs} current={tab} />
        {tab === "trip" && <TripTab t={t} />}
        {tab === "vendors" && <VendorsTab t={t} />}
        {tab === "final" && <FinalTab t={t} />}
        {tab === "history" && (
          <Card>
            <History items={t.history} />
          </Card>
        )}
      </div>
    </>
  );
}

/** The one orange button of this page lives here, and changes with the status. */
function NextStep({ t }: { t: AdminTrip }) {
  const { chip, until, words } = adminStatus(t);
  const release = useAction(() => take(api.POST("/api/v1/admin/trip-requests/{id}/release", path(t.id))), {
    refresh,
    done: "Sent to vendors",
  });
  const quoted = t.vendors.filter((v) => v.quotation).length;
  const go = (href: string, label: string) => (
    <ButtonLink kind="primary" href={href} scroll={false}>
      {label}
    </ButtonLink>
  );
  const drafting = t.finalQuotation?.status === "draft";
  const editor = `/admin/requests/${t.id}/quotation`;
  let text: ReactNode = null;
  let action: ReactNode = null;
  if (t.booking) {
    action =
      t.booking.status === "awaiting_payment" ? (
        go(`/admin/bookings/${t.booking.id}`, "Open booking")
      ) : (
        <ButtonLink href={`/admin/bookings/${t.booking.id}`}>Open booking</ButtonLink>
      );
    text = <span className="font-mono">{t.booking.reference}</span>;
  } else if (t.status === "pending_admin") {
    text =
      "Requests wait for you because that is switched on in Settings. Check the details, then send it to the vendors of this destination.";
    action = (
      <Button kind="primary" busy={release.isPending} onClick={() => release.mutate()}>
        Send to vendors
      </Button>
    );
  } else if (t.status === "quotes_received") {
    text = `${quoted} of ${plural(t.vendors.length, "vendor quotation")} in.`;
    action = drafting ? go(editor, "Finish the quotation") : go("?tab=vendors", "Compare quotations");
  } else if (t.status === "no_quotes") {
    text = t.vendors.length
      ? "Give the vendors more time, or add another vendor."
      : "No vendor serves this destination. Add one, or write the quotation yourself.";
    action = go("?tab=vendors", "Find vendors");
  } else if (t.status === "changes_requested") {
    text = t.finalQuotation?.userNote
      ? `“${t.finalQuotation.userNote}”`
      : "The date has changed, so the quotation has to be sent again.";
    action = go(drafting ? editor : "?tab=final", drafting ? "Finish the quotation" : "Make changes");
  } else if (t.status === "expired") {
    text = "The traveller did not answer in time. You can send a new version.";
    action = go("?tab=final", "Send again");
  } else if (t.status === "date_change_requested") text = t.dateChange ? `You wrote: “${t.dateChange.note}”` : null;
  else if (t.status === "open_for_quotes")
    text = t.vendors.length
      ? `${plural(t.vendors.length, "vendor")} asked, ${quoted} answered with a quotation.`
      : "No vendor has been asked yet.";
  else if (t.closedReason) text = t.closedReason;
  return (
    <ActionBanner chip={chip} until={until} title={words} action={action}>
      {text}
    </ActionBanner>
  );
}
