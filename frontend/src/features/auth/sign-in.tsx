"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/cn";
import { DEMO } from "@/lib/config";
import { EmailSignIn } from "./email-sign-in";
import { UserSignIn } from "./user-sign-in";

/** S1: one page for everybody. A traveller signs in by phone, a trip partner by email. */
export function SignIn() {
  return useSearchParams().get("as") === "partner" ? <EmailSignIn /> : <UserSignIn />;
}

/** The two choices. Which one is open lives in the address, so a bookmark opens on the right one. */
export function Who() {
  const params = useSearchParams();
  const partner = params.get("as") === "partner";
  const next = params.get("next");
  const href = (as?: string) => {
    const q = new URLSearchParams({ ...(as && { as }), ...(next && { next }) }).toString();
    return q ? `/sign-in?${q}` : "/sign-in";
  };
  const choices: [string, string, boolean][] = [
    [href(), "Traveller", !partner],
    [href("partner"), "Trip partner", partner],
  ];
  return (
    <>
      <nav aria-label="Who is signing in" className="grid grid-cols-2 gap-1 rounded-control border border-line p-1">
        {choices.map(([to, label, on]) => (
          <Link
            key={label}
            href={to}
            replace
            aria-current={on ? "page" : undefined}
            className={cn(
              "grid min-h-11 place-items-center rounded-[3px] text-small font-semibold transition-colors duration-200",
              on ? "bg-brand text-surface" : "text-muted hover:bg-brand-tint hover:text-ink",
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
      {DEMO && (
        <p className="text-small text-muted">
          Just looking?{" "}
          <Link href="/demo" className="font-semibold text-brand underline underline-offset-4">
            Open the demo
          </Link>
        </p>
      )}
    </>
  );
}
