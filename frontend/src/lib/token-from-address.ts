"use client";

import { useSyncExternalStore } from "react";

let token: string | null = null;
/**
 * Invitation and reset links carry their token after the #, which is never sent to a server.
 * It is read once and taken out of the address, so it does not stay in the history.
 */
function read() {
  if (token === null) {
    token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    if (token) window.history.replaceState(null, "", window.location.pathname);
  }
  return token;
}
const never = () => () => undefined;
/** Null while the page is still being drawn on the server. */
export const useAddressToken = () => useSyncExternalStore(never, read, () => null);
