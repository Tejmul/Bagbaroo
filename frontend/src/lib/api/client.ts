"use client";

import createClient from "openapi-fetch";
import { accessToken, refresh } from "@/lib/auth/session";
import { API_URL } from "@/lib/config";
import { offline, toApiError } from "./error";
import type { paths } from "./schema";

/** The only way a page talks to the backend: adds the token, refreshes once on a 401, throws a typed error. */
async function send(request: Request): Promise<Response> {
  const again = request.clone();
  const go = async (r: Request) => {
    if (accessToken()) r.headers.set("Authorization", `Bearer ${accessToken()}`);
    try {
      return await fetch(r);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") throw e;
      throw offline();
    }
  };
  let res = await go(request);
  if (res.status === 401 && accessToken() && (await refresh())) res = await go(again);
  if (!res.ok) throw await toApiError(res);
  return res;
}

// Signing in sets the refresh cookie, which the browser only keeps when credentials are on. Its path limits it to /auth.
export const api = createClient<paths>({ baseUrl: API_URL, credentials: "include", fetch: send });

/** Takes the answer out of the client's wrapper. Failures have already been thrown by `send`. */
export const take = async <T>(call: Promise<{ data?: T }>): Promise<T> => (await call).data as T;
