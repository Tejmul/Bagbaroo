"use client";

import { CircleAlert, CircleCheck, X } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";

interface Toast {
  id: number;
  text: string;
  kind: "done" | "error";
  reference: string;
}
let toasts: Toast[] = [];
let next = 1;
const listeners = new Set<() => void>();
const set = (list: Toast[]) => {
  toasts = list;
  listeners.forEach((f) => f());
};
const close = (id: number) => set(toasts.filter((t) => t.id !== id));

export function toast(text: string, kind: Toast["kind"] = "done", reference = "") {
  const id = next++;
  set([...toasts.filter((t) => t.text !== text).slice(-2), { id, text, kind, reference }]);
  setTimeout(() => close(id), kind === "done" ? 4000 : 9000);
}

/** What went wrong is over: the person has tried again or moved on. */
export const clearErrors = () => {
  if (toasts.some((t) => t.kind === "error")) set(toasts.filter((t) => t.kind !== "error"));
};

const NONE: Toast[] = [];
export function Toaster() {
  const list = useSyncExternalStore(
    (f) => {
      listeners.add(f);
      return () => void listeners.delete(f);
    },
    () => toasts,
    () => NONE,
  );
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-4 top-4 z-50 grid justify-items-center gap-2">
      {list.map((t) => (
        <div
          key={t.id}
          className={cn(
            "pointer-events-auto flex max-w-md animate-enter items-start gap-3 rounded-card border bg-surface py-3 pl-4 pr-2 shadow-float",
            t.kind === "error" ? "border-danger" : "border-line",
          )}
        >
          {t.kind === "error" ? (
            <CircleAlert className="mt-0.5 size-5 shrink-0 text-danger" strokeWidth={1.75} aria-hidden />
          ) : (
            <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" strokeWidth={1.75} aria-hidden />
          )}
          <p className="text-body">
            {t.text}
            {t.reference && <span className="text-muted"> (Ref {t.reference})</span>}
          </p>
          <button
            type="button"
            aria-label="Close"
            onClick={() => close(t.id)}
            className="-my-2 grid size-11 shrink-0 place-items-center text-muted"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}
