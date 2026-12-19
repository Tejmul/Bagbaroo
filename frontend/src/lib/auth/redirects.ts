import type { Role } from "@/lib/api/types";

export const HOME: Record<Role, string> = { user: "/home", vendor: "/vendor/requests", admin: "/admin" };
const PARTNER = "/sign-in?as=partner";
/** One sign-in page. Nothing in its address says "admin": the admin signs in where trip partners do. */
export const SIGN_IN: Record<Role, string> = { user: "/sign-in", vendor: PARTNER, admin: PARTNER };
export const signInThenBack = (role: Role, back: string) =>
  `${SIGN_IN[role]}${role === "user" ? "?" : "&"}next=${encodeURIComponent(back)}`;

export const roleOfPath = (path: string): Role =>
  /^\/admin(\/|$)/.test(path) ? "admin" : /^\/vendor(\/|$)/.test(path) ? "vendor" : "user";

/** Where to go after signing in. Only a page of this website, and only one that belongs to the role. */
export function afterSignIn(role: Role, next: string | null): string {
  if (!next || !/^\/(?![/\\])/.test(next)) return HOME[role];
  const url = new URL(next, "https://site.invalid");
  if (url.origin !== "https://site.invalid" || roleOfPath(url.pathname) !== role || url.pathname === "/sign-in")
    return HOME[role];
  return url.pathname + url.search;
}
