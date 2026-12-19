"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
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

/** D1: opens the app as one of three people, with no code or password. It exists only where the backend allows it. */
export function Demo() {
  const router = useRouter();
  const [error, setError] = useState("");
  const open = useAction((as: Role) => take(api.POST("/api/v1/auth/demo", { body: { as } })), {
    onDone: (session) => {
      signedIn(session);
      router.push(HOME[session.profile.role]);
    },
    onError: (e) => {
      setError(
        e.status === 404
          ? "Demo sign-in is switched off on the backend, or the sample data is missing. Set DEMO_LOGIN=true in backend/.env, run pnpm seed, and start the backend again."
          : e.message,
      );
      return true;
    },
  });
  return (
    <AuthFrame
      title="See the whole app"
      note="Choose who to be. No code or password is needed here, because this is a demo on your own computer."
    >
      <ul className="grid gap-3">
        {PEOPLE.map((p) => (
          <li key={p.as}>
            <button
              type="button"
              disabled={open.isPending}
              onClick={() => {
                setError("");
                open.mutate(p.as);
              }}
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
      <FieldError>{error}</FieldError>
      <div className="grid gap-2 text-small text-muted">
        <p>
          One browser holds one sign-in. To watch two sides at once, for example the traveller and the admin, open the
          second one in a private window.
        </p>
        <p>
          If the lists are empty, run <span className="font-mono text-ink">pnpm demo</span> in the backend folder once.
        </p>
      </div>
    </AuthFrame>
  );
}
