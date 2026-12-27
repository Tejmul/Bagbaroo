"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { AuthFrame } from "@/features/auth/frame";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Role } from "@/lib/api/types";
import { HOME } from "@/lib/auth/redirects";
import { signedIn } from "@/lib/auth/session";

const PEOPLE: { as: Role; title: string; who: string; text: string }[] = [
  {
    as: "user",
    title: "Traveller",
    who: "Priya Nair",
    text: "Trips at every stage: a draft, one being prepared, a quotation to decide on, one waiting for payment, and a confirmed trip with its chat.",
  },
  {
    as: "vendor",
    title: "Trip partner",
    who: "Sea Breeze Holidays",
    text: "A new request to quote for, quotations already sent, and a confirmed trip to run. No traveller names anywhere.",
  },
  {
    as: "admin",
    title: "Admin",
    who: "The owner",
    text: "Today's list: a quotation to finalise and a payment to record. Then packages, people, the template and settings.",
  },
];

/** Opens the app as one of the three demo people. It works only where the backend allows it. */
function useDemo() {
  const router = useRouter();
  const [error, setError] = useState("");
  const open = useAction((as: Role) => take(api.POST("/api/v1/auth/demo", { body: { as } })), {
    onDone: (session) => {
      signedIn(session);
      router.push(HOME[session.profile.role]);
    },
    onError: (e) => {
      setError(
        e.status === 404 ? "The demo is switched off on this server, or its sample data is missing." : e.message,
      );
      return true;
    },
  });
  return {
    error,
    busy: open.isPending,
    open: (as: Role) => {
      setError("");
      open.mutate(as);
    },
  };
}

/** D1: opens the app as one of three people, with no code or password, and says what is prepared for each. */
export function Demo() {
  const demo = useDemo();
  return (
    <AuthFrame
      title="See the whole app"
      note="Choose who to be. No code or password is needed here, because this is a demo with made-up trips."
    >
      <ul className="grid gap-3">
        {PEOPLE.map((p) => (
          <li key={p.as}>
            <button
              type="button"
              disabled={demo.busy}
              onClick={() => demo.open(p.as)}
              className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 rounded-card border border-line bg-surface p-4 text-left transition-colors duration-200 enabled:hover:border-brand enabled:hover:bg-brand-tint disabled:opacity-60"
            >
              <span className="grid gap-1">
                <span className="eyebrow text-accent">{p.who}</span>
                <span className="display text-h3">{p.title}</span>
                <span className="text-small text-muted">{p.text}</span>
              </span>
              <ArrowRight
                className="size-5 text-brand transition-transform duration-200 group-hover:translate-x-1"
                strokeWidth={1.5}
                aria-hidden
              />
            </button>
          </li>
        ))}
      </ul>
      <FieldError>{demo.error}</FieldError>
      <p className="text-small text-muted">
        One browser holds one sign-in. To watch two sides at once, for example the traveller and the admin, open the
        second one in a private window.
      </p>
    </AuthFrame>
  );
}

/** The same three as a row above the sign-in form, while the website is being tested (S1). */
export function DemoRow() {
  const demo = useDemo();
  return (
    <section aria-label="Demo" className="grid gap-3 rounded-card border border-line bg-page p-3">
      <p className="text-small text-muted">
        <span className="font-semibold text-ink">Just testing?</span> Open the app as one of these, with no code or
        password.
      </p>
      <div className="grid grid-cols-3 gap-2">
        {PEOPLE.map((p) => (
          <Button key={p.as} kind="secondary" disabled={demo.busy} onClick={() => demo.open(p.as)} className="px-2">
            {p.title}
          </Button>
        ))}
      </div>
      <FieldError>{demo.error}</FieldError>
      <Link
        href="/demo"
        className="justify-self-start text-small font-semibold text-brand underline underline-offset-4"
      >
        What each one shows
      </Link>
    </section>
  );
}
