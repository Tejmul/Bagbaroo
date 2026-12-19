"use client";

import { Bell, Compass, House, MessageCircle, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { useChats } from "@/features/chat/data";
import { useUnreadNotices } from "@/features/notifications/data";
import { useTrips } from "@/features/trips/data";
import { tripStatus } from "@/features/trips/status";
import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/cn";
import { BUSINESS } from "@/lib/config";
import { SkipLink, Wordmark } from "./shell";

/** Phone first: four labelled items at the bottom, which move to the top on a laptop. */
export function UserShell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const { status, profile } = useSession();
  const user = profile?.role === "user";
  return (
    <div className={cn("flex min-h-dvh flex-col", user && "max-md:pb-[calc(4.5rem+env(safe-area-inset-bottom))]")}>
      <SkipLink />
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-3 px-4 lg:gap-6">
          <Wordmark href={user ? "/home" : "/"} />
          {user && <UserNav className="max-md:hidden" />}
          {user ? (
            <NoticeLink href="/notifications" />
          ) : status === "out" ? (
            <ButtonLink kind="quiet" href="/sign-in">
              Sign in
            </ButtonLink>
          ) : profile ? (
            <ButtonLink kind="quiet" href={profile.role === "admin" ? "/admin" : "/vendor/requests"}>
              Go to my work
            </ButtonLink>
          ) : (
            <span />
          )}
        </div>
      </header>
      <main
        id="main"
        className={cn("mx-auto w-full flex-1 px-4 py-6 md:py-10", wide ? "max-w-[1200px]" : "max-w-[960px]")}
      >
        {children}
      </main>
      <Footer />
      {user && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-float md:hidden">
          <UserNav bottom />
        </div>
      )}
    </div>
  );
}

export function NoticeLink({ href }: { href: string }) {
  const unread = useUnreadNotices();
  return (
    <Link
      href={href}
      className="relative -mr-2 inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-control px-2 text-small font-semibold text-brand hover:bg-brand-tint"
    >
      <Bell className="size-5" strokeWidth={1.75} aria-hidden />
      Notifications
      {unread > 0 && (
        <span className="tabular grid min-w-5 place-items-center rounded-pill bg-brand px-1.5 text-caption leading-5 text-surface">
          {unread}
          <span className="sr-only"> unread</span>
        </span>
      )}
    </Link>
  );
}

function UserNav({ bottom = false, className }: { bottom?: boolean; className?: string }) {
  const path = usePathname();
  const trips = useTrips();
  const chats = useChats();
  const items = [
    { href: "/home", label: "Home", icon: House, dot: false, on: /^\/(home|destinations|packages)/.test(path) },
    {
      href: "/trips",
      label: "My trips",
      icon: Compass,
      dot: !!trips.data?.items.some((t) => tripStatus(t).chip === "Your move"),
      on: path.startsWith("/trips"),
    },
    {
      href: "/messages",
      label: "Messages",
      icon: MessageCircle,
      dot: !!chats.data?.items.some((c) => c.unread > 0),
      on: path.startsWith("/messages"),
    },
    { href: "/account", label: "Account", icon: UserRound, dot: false, on: path === "/account" },
  ];
  return (
    <nav aria-label="Main" className={className}>
      <ul className={cn("flex", bottom ? "justify-around" : "gap-1")}>
        {items.map(({ href, label, icon: Icon, dot, on }) => (
          <li key={href} className={cn(bottom && "flex-1")}>
            <Link
              href={href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "flex items-center font-semibold",
                bottom
                  ? "min-h-18 flex-col justify-center gap-1 text-caption"
                  : "min-h-11 gap-2 whitespace-nowrap rounded-control px-2 text-small hover:bg-brand-tint lg:px-3",
                on ? "text-brand" : "text-muted",
                on && !bottom && "bg-brand-tint",
              )}
            >
              <span className={cn("relative", bottom && "rounded-pill px-4 py-1", on && bottom && "bg-brand-tint")}>
                <Icon className={bottom ? "size-6" : "size-5"} strokeWidth={1.75} aria-hidden />
                {dot && (
                  <span
                    className={cn(
                      "absolute size-2.5 rounded-pill border-2 border-surface bg-danger",
                      bottom ? "right-3 top-0.5" : "-right-1 -top-1",
                    )}
                  />
                )}
              </span>
              <span>
                {label}
                {dot && <span className="sr-only"> (something is waiting for you)</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Footer() {
  return (
    <footer className="mt-10 border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-5 text-small text-muted">
        <p>{BUSINESS}</p>
        <ul className="flex flex-wrap gap-x-5">
          {[
            ["/partners/apply", "Become a partner"],
            ["/terms", "Terms"],
            ["/privacy", "Privacy"],
            ["/cancellation-policy", "Cancellation policy"],
          ].map(([href, label]) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-11 items-center text-brand hover:underline">
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
