"use client";

import { useSyncExternalStore } from "react";
import { ApiError, offline, toApiError } from "@/lib/api/error";
import type { Dto } from "@/lib/api/types";
import { API_URL } from "@/lib/config";

/**
 * The session lives in memory only (SECURITY.md 3.5): a page reload asks the backend for a new access token
 * with the HttpOnly cookie, and nothing is ever written to web storage.
 */
export type Profile = Dto<"SessionProfileDto">;
export type Session = { status: "loading" | "out"; profile: null } | { status: "in"; profile: Profile };

const LOADING: Session = { status: "loading", profile: null };
const OUT: Session = { status: "out", profile: null };

let session: Session = LOADING;
let token = "";
let refreshing: Promise<boolean> | null = null;
const listeners = new Set<() => void>();
const tabs = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("session");

/** Run when the person changes, before anything is drawn again: their data must not stay for the next one. */
let forget: () => void = () => undefined;
export const onPersonChange = (f: () => void) => {
  forget = f;
};

const set = (next: Session, accessToken = "") => {
  const before = session.profile?.id;
  token = accessToken;
  session = next;
  if (before && before !== next.profile?.id) forget();
  listeners.forEach((f) => f());
};

/** Signing in or out in one tab is picked up by the others. */
tabs?.addEventListener("message", () => quietly());

export function signedIn({ accessToken, profile }: Dto<"SessionDto">) {
  set({ status: "in", profile }, accessToken);
  tabs?.postMessage("changed");
}
export function renameProfile(displayName: string) {
  if (session.status === "in") set({ status: "in", profile: { ...session.profile, displayName } }, token);
}
export function sessionEnded() {
  set(OUT);
}

const post = (path: string) =>
  fetch(`${API_URL}/api/v1/auth/${path}`, {
    method: "POST",
    credentials: "include",
    headers: { "X-Requested-With": "web" },
  });

export async function signOut() {
  const res = await post("logout").catch(() => null);
  if (!res?.ok) throw res ? await toApiError(res) : offline();
  set(OUT);
  tabs?.postMessage("changed");
}

/**
 * Trades the cookie for a new access token. The cookie changes on every use, so only one refresh may run at a time:
 * one promise inside this tab, one browser lock across tabs.
 */
export function refresh(): Promise<boolean> {
  refreshing ??= withLock(async () => {
    const res = await post("refresh").catch(() => null);
    if (res?.ok) {
      const body = (await res.json()) as Dto<"SessionDto">;
      set({ status: "in", profile: body.profile }, body.accessToken);
      return true;
    }
    // Only the backend ends a session. A lost connection or a busy server does not.
    if (res?.status === 401 || res?.status === 403) {
      set(OUT);
      return false;
    }
    if (session.status === "loading") setTimeout(quietly, 3000);
    throw res ? await toApiError(res) : offline();
  }).finally(() => {
    refreshing = null;
  });
  return refreshing;
}
const withLock = async (work: () => Promise<boolean>): Promise<boolean> =>
  "locks" in navigator ? await navigator.locks.request("session-refresh", work) : work();

const quietly = () => void refresh().catch(() => undefined);

let restored = false;
export function restoreSession() {
  if (restored) return;
  restored = true;
  quietly();
}

export const accessToken = () => token;

/** A token with at least half a minute left, for the chat socket. */
export async function freshToken(): Promise<string> {
  const exp = token
    ? (JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { exp: number }).exp
    : 0;
  if (exp * 1000 < Date.now() + 30_000 && !(await refresh()))
    throw new ApiError(401, "UNAUTHENTICATED", "Please sign in again.");
  return token;
}

const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
export const useSession = () =>
  useSyncExternalStore(
    subscribe,
    () => session,
    () => LOADING,
  );
