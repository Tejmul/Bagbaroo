import type { Chip } from "@/components/ui/status-chip";
import type { Route } from "@/components/ui/route-line";
import type { Dto } from "@/lib/api/types";

export type UserTrip = Dto<"UserTripRequestDto">;
export type VendorRequest = Dto<"VendorRequestDto">;
export type AdminTrip = Dto<"AdminTripRequestDto">;
export type BookingStatus = Dto<"RequestBookingDto">["status"];

export interface Status {
  chip: Chip;
  until?: string | null;
}

const BOOKING: Record<BookingStatus, Chip> = {
  awaiting_payment: "Waiting",
  confirmed: "Confirmed",
  in_progress: "On trip",
  completed: "Done",
  cancelled: "Closed",
};
export const bookingChip = (status: BookingStatus, admin = false): Chip =>
  admin && status === "awaiting_payment" ? "Your move" : BOOKING[status];

export function tripStatus(t: UserTrip): Status {
  if (t.booking) return { chip: bookingChip(t.booking.status) };
  switch (t.status) {
    case "draft":
      return { chip: "Draft" };
    case "quotation_sent":
      return { chip: "Your move", until: t.quotation?.validUntil };
    case "date_change_requested":
      return { chip: "Your move" };
    case "declined":
    case "expired":
    case "cancelled":
      return { chip: "Closed" };
    default:
      return { chip: "Waiting" };
  }
}

/** The five stops a traveller sees. What is happening now is said once, in the banner above them. */
export function tripRoute(t: UserTrip): Route {
  const { chip } = tripStatus(t);
  const at = t.booking
    ? {
        awaiting_payment: 3,
        confirmed: 4,
        in_progress: 4,
        completed: 5,
        cancelled: t.booking.paymentStatus === "unpaid" ? 3 : 4,
      }[t.booking.status]
    : t.status === "draft"
      ? 0
      : ["quotation_sent", "declined", "expired"].includes(t.status)
        ? 2
        : 1;
  const preparing = at === 1 && chip === "Waiting";
  return {
    stops: [
      "Request sent",
      preparing ? "Preparing your quotation" : "Quotation prepared",
      "Your decision",
      "Payment",
      "Trip",
    ],
    at,
    yourMove: chip === "Your move" || chip === "Draft",
    stopped: chip === "Closed",
  };
}

export function requestStatus(r: VendorRequest): Status {
  if (r.invitationStatus === "selected") return { chip: "Confirmed" };
  if (r.invitationStatus === "not_selected" || r.invitationStatus === "declined") return { chip: "Closed" };
  if (r.invitationStatus === "quoted") return { chip: "Waiting" };
  return r.canQuote ? { chip: "Your move", until: r.respondBy } : { chip: "Closed" };
}
export const requestRoute = (r: VendorRequest): Route => ({
  ...vendorStops(r),
  yourMove: requestStatus(r).chip === "Your move",
});
function vendorStops(r: VendorRequest): Route {
  const stops = ["New request", "Quotation sent", "Decision", "Trip"];
  switch (r.invitationStatus) {
    case "selected":
      return { stops, at: 3, note: "Your quotation was chosen. The chat opens when the trip is confirmed." };
    case "not_selected":
      return { stops, at: 2, stopped: true, note: "Another quotation was chosen, or the trip did not go ahead." };
    case "declined":
      return { stops, at: 0, stopped: true, note: "You told us you cannot do this trip." };
    case "quoted":
      return { stops, at: 2, note: "We have your quotation. We will tell you as soon as there is a decision." };
    default:
      return r.canQuote
        ? { stops, at: 0, note: "Fill in the quotation and send it before the time runs out." }
        : { stops, at: 0, stopped: true, note: "This request is no longer open for quotations." };
  }
}

/** The admin sees the real state in words, beside the shared chip. */
const ADMIN: Record<AdminTrip["status"], [Chip, string]> = {
  draft: ["Draft", "Traveller is still filling it in"],
  pending_admin: ["Your move", "Send it to vendors"],
  open_for_quotes: ["Waiting", "Waiting for vendor quotations"],
  quotes_received: ["Your move", "Finalise the quotation"],
  date_change_requested: ["Waiting", "Waiting for a new date"],
  quotation_sent: ["Waiting", "Waiting for the traveller to decide"],
  changes_requested: ["Your move", "Make the changes asked for"],
  accepted: ["Confirmed", "Accepted"],
  declined: ["Closed", "Declined by the traveller"],
  expired: ["Closed", "Quotation expired"],
  no_quotes: ["Your move", "No quotations came in"],
  cancelled: ["Closed", "Cancelled"],
};
const ADMIN_BOOKING: Record<BookingStatus, string> = {
  awaiting_payment: "Accepted, waiting for payment",
  confirmed: "Booked",
  in_progress: "Travelling now",
  completed: "Trip finished",
  cancelled: "Booking cancelled",
};
export const adminStateWords = (status: AdminTrip["status"], booking?: BookingStatus) =>
  booking ? ADMIN_BOOKING[booking] : ADMIN[status][1];
/** The filters above the table: short words, the admin's own moves first. */
export const ADMIN_STATES: { key: AdminTrip["status"]; words: string }[] = [
  { key: "pending_admin", words: "To release" },
  { key: "quotes_received", words: "To finalise" },
  { key: "changes_requested", words: "Changes asked" },
  { key: "no_quotes", words: "No quotations" },
  { key: "open_for_quotes", words: "With vendors" },
  { key: "quotation_sent", words: "With traveller" },
  { key: "date_change_requested", words: "New date asked" },
  { key: "accepted", words: "Accepted" },
  { key: "declined", words: "Declined" },
  { key: "expired", words: "Expired" },
  { key: "cancelled", words: "Cancelled" },
  { key: "draft", words: "Draft" },
];

export function adminStatus(t: AdminTrip): Status & { words: string } {
  if (t.booking) return { chip: bookingChip(t.booking.status, true), words: ADMIN_BOOKING[t.booking.status] };
  const [chip, words] = ADMIN[t.status];
  const deadlines = t.vendors.filter((v) => v.status === "invited" || v.status === "viewed").map((v) => v.respondBy);
  const until =
    t.status === "quotation_sent"
      ? t.finalQuotation?.validUntil
      : t.status === "open_for_quotes"
        ? deadlines.sort().at(-1)
        : null;
  return { chip, words, until };
}
export const adminRoute = (t: AdminTrip): Route => ({
  ...adminStops(t),
  yourMove: adminStatus(t).chip === "Your move",
});
function adminStops(t: AdminTrip): Route {
  const stops = ["Request", "Vendor quotations", "Final quotation", "Traveller decides", "Payment", "Trip"];
  if (t.booking) {
    const at = {
      awaiting_payment: 4,
      confirmed: 5,
      in_progress: 5,
      completed: 6,
      cancelled: t.booking.paymentStatus === "unpaid" ? 4 : 5,
    }[t.booking.status];
    return { stops, at, stopped: t.booking.status === "cancelled" };
  }
  const at: Record<AdminTrip["status"], number> = {
    draft: 0,
    pending_admin: 0,
    open_for_quotes: 1,
    no_quotes: 1,
    date_change_requested: 1,
    quotes_received: 2,
    changes_requested: 2,
    quotation_sent: 3,
    declined: 3,
    expired: 3,
    accepted: 4,
    cancelled: t.finalQuotation ? 3 : 1,
  };
  return { stops, at: at[t.status], stopped: ["declined", "expired", "cancelled"].includes(t.status) };
}
