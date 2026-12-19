"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { asApiError, type ApiError } from "@/lib/api/error";

export type SaveState = "saved" | "saving" | "unsaved" | "failed";

/**
 * Saves a document a second after the last change, one save at a time, and again when the connection returns.
 * `flush` saves whatever is left, for use before sending or previewing.
 */
export function useAutosave<T>(save: (value: T) => Promise<unknown>) {
  const [state, setState] = useState<SaveState>("saved");
  const [error, setError] = useState<ApiError | null>(null);
  const waiting = useRef<{ value: T } | null>(null);
  const running = useRef<Promise<void> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(save);
  useEffect(() => {
    latest.current = save;
  });

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    while (running.current || waiting.current) {
      if (running.current) {
        await running.current;
        continue;
      }
      const next = waiting.current!;
      waiting.current = null;
      setState("saving");
      let failure: unknown = null;
      running.current = latest
        .current(next.value)
        .then(
          () => undefined,
          (e: unknown) => {
            failure = e;
          },
        )
        .finally(() => {
          running.current = null;
        });
      await running.current;
      if (failure) {
        waiting.current ??= next;
        setError(asApiError(failure));
        setState("failed");
        throw failure;
      }
    }
    setError(null);
    setState("saved");
  }, []);

  const change = useCallback(
    (value: T) => {
      waiting.current = { value };
      setState("unsaved");
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush().catch(() => undefined), 1000);
    },
    [flush],
  );

  useEffect(() => {
    const retry = () => void flush().catch(() => undefined);
    const warn = (e: BeforeUnloadEvent) => {
      if (waiting.current || running.current) e.preventDefault();
    };
    window.addEventListener("online", retry);
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("online", retry);
      window.removeEventListener("beforeunload", warn);
      retry();
    };
  }, [flush]);

  return { state, error, change, flush };
}

export const SAVE_WORDS: Record<SaveState, string> = {
  saved: "Saved",
  saving: "Saving…",
  unsaved: "Not saved yet",
  failed: "Not saved",
};
