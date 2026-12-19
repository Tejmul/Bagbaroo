"use client";

import { useEffect, useRef } from "react";
import { TURNSTILE_SITE_KEY } from "@/lib/config";

interface Turnstile {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}
const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<void> | null = null;
const load = () =>
  (loading ??= new Promise((done, fail) => {
    const script = Object.assign(document.createElement("script"), {
      src: SRC,
      async: true,
      onload: () => done(),
      onerror: fail,
    });
    document.head.append(script);
  }));

/** Local development runs without a site key, against a backend with the fake check. */
export const FIRST_BOT_TOKEN = TURNSTILE_SITE_KEY ? "" : "local";

/** Proves a person is there before we send an SMS or an email. Change `round` to ask for a new proof. */
export function BotCheck({ onToken, round = 0 }: { onToken: (token: string) => void; round?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const report = useRef(onToken);
  useEffect(() => {
    report.current = onToken;
  });
  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let id: string | undefined;
    let gone = false;
    report.current("");
    void load().then(() => {
      if (gone || !box.current) return;
      id = window.turnstile?.render(box.current, {
        sitekey: TURNSTILE_SITE_KEY,
        callback: (token: string) => report.current(token),
        "expired-callback": () => report.current(""),
      });
    });
    return () => {
      gone = true;
      if (id) window.turnstile?.remove(id);
    };
  }, [round]);
  return TURNSTILE_SITE_KEY ? <div ref={box} className="min-h-[65px]" /> : null;
}
