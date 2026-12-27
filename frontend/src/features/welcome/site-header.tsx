"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { SkipLink, Wordmark } from "@/components/layout/shell";
import { HOME } from "@/lib/auth/redirects";
import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/cn";
import { DEMO } from "@/lib/config";

/**
 * Clear over the opening photograph, white once the page has moved.
 * It slides away while the page scrolls down and returns when it scrolls up.
 * The orange button appears here only after the one under the opening line has scrolled away, so there is never a second.
 */
export function SiteHeader() {
  const { status, profile } = useSession();
  const [moved, setMoved] = useState(false);
  const [past, setPast] = useState(false);
  const [away, setAway] = useState(false);
  useEffect(() => {
    let last = scrollY;
    const read = () => {
      setMoved(scrollY > 24);
      setPast(scrollY > innerHeight * 0.75);
      // Out of the way while reading on, back the moment the page moves up.
      if (Math.abs(scrollY - last) > 6) setAway(scrollY > last && scrollY > innerHeight * 0.5);
      last = scrollY;
    };
    read();
    addEventListener("scroll", read, { passive: true });
    return () => removeEventListener("scroll", read);
  }, []);
  const link =
    "inline-flex min-h-11 items-center whitespace-nowrap px-2 text-small font-semibold underline-offset-4 hover:underline";
  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 transition-[translate,background-color,border-color,color] duration-500 ease-out focus-within:translate-y-0 motion-reduce:translate-y-0",
        away && "-translate-y-full",
        moved ? "border-b border-line bg-surface text-ink" : "on-dark border-b border-transparent text-surface",
      )}
    >
      <SkipLink />
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between gap-4 px-5 md:h-20 md:px-10">
        <Wordmark href="/" tone={moved ? "colour" : "light"} className="transition-colors duration-500" />
        <nav aria-label="Account" className="flex items-center gap-1 md:gap-5">
          {DEMO && status === "out" && (
            <Link href="/demo" className={link}>
              Demo
            </Link>
          )}
          {status === "out" && (
            <Link href="/sign-in" className={link}>
              Sign in
            </Link>
          )}
          {profile && (
            <Link href={HOME[profile.role]} className={link}>
              {profile.role === "user" ? "Open home" : "Go to my work"}
            </Link>
          )}
          {past && profile?.role !== "vendor" && profile?.role !== "admin" && (
            <ButtonLink kind="primary" href="/plan/1" className="min-h-10 animate-enter whitespace-nowrap px-4 md:px-5">
              Plan a trip
            </ButtonLink>
          )}
        </nav>
      </div>
    </header>
  );
}
