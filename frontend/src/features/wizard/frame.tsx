"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Button, Why } from "@/components/ui/button";
import { STEPS, stepPath } from "./data";

interface Props {
  step: number;
  tripId?: string;
  title: string;
  hint?: ReactNode;
  children: ReactNode;
  /** Why Continue cannot be pressed yet; empty when it can. */
  missing?: string;
  busy?: boolean;
  action?: string;
  onContinue: () => void;
}

/** One question, one set of big buttons, and always the same way forward. */
export function StepFrame({
  step,
  tripId,
  title,
  hint,
  children,
  missing = "",
  busy,
  action = "Continue",
  onContinue,
}: Props) {
  const router = useRouter();
  const back = step === 1 ? "/home" : tripId ? stepPath(step - 1, tripId) : `/plan/${step - 1}`;
  return (
    <form
      noValidate
      className="flex min-h-dvh flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        if (!missing && !busy) onContinue();
      }}
    >
      <header className="sticky top-0 z-20 border-b border-line bg-surface">
        <div className="mx-auto grid max-w-[560px] gap-2 px-4 pb-3 pt-1">
          <div className="flex items-center justify-between">
            <Link
              href={tripId ? "/trips" : "/home"}
              className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 font-semibold text-brand hover:bg-brand-tint"
            >
              <ArrowLeft className="size-5" strokeWidth={1.75} aria-hidden />
              Plan a trip
            </Link>
            <p className="tabular text-small text-muted">
              <span className="sr-only">Step </span>
              {step} <span aria-hidden>/</span>
              <span className="sr-only">of</span> {STEPS}
            </p>
          </div>
          <div aria-hidden className="h-1.5 overflow-hidden rounded-pill bg-line">
            <div
              className="h-full origin-left rounded-pill bg-brand transition-transform duration-200 ease-out"
              style={{ transform: `scaleX(${step / STEPS})` }}
            />
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-[560px] flex-1 animate-enter px-4 pb-10 pt-6">
        <h1 className="display text-h2">{title}</h1>
        {hint && <p className="mt-1 text-muted">{hint}</p>}
        <div className="mt-6 grid gap-6">{children}</div>
      </main>
      <footer className="sticky bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-[560px] gap-2 px-4 py-3">
          <Why show={!!missing}>{missing}</Why>
          <div className="grid grid-cols-[1fr_2fr] gap-3">
            <Button disabled={busy} onClick={() => router.push(back)}>
              Back
            </Button>
            <Button type="submit" kind="primary" busy={busy} disabled={!!missing}>
              {action}
            </Button>
          </div>
        </div>
      </footer>
    </form>
  );
}
