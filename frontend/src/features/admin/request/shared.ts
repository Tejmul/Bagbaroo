/** What the parts of the request page have in common. */
export const path = (id: string) => ({ params: { path: { id } } });
export const refresh = [["admin-trips"], ["admin-bookings"]];
export const QUOTING = ["open_for_quotes", "quotes_received", "no_quotes"];
export const OPEN = ["pending_admin", ...QUOTING, "quotation_sent", "changes_requested", "expired"];
