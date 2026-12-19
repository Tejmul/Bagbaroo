"use client";

import { useSyncExternalStore } from "react";

/** The current minute, shared by every countdown on the page. 0 on the server, where there is no visitor's clock. */
let now = 0;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

const subscribe = (f: () => void) => {
  listeners.add(f);
  timer ??= setInterval(() => {
    now = Date.now();
    listeners.forEach((l) => l());
  }, 30_000);
  return () => {
    listeners.delete(f);
    if (!listeners.size) {
      clearInterval(timer);
      timer = undefined;
      now = 0;
    }
  };
};
export const useNow = () =>
  useSyncExternalStore(
    subscribe,
    () => (now ||= Date.now()),
    () => 0,
  );
