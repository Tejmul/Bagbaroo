"use client";

import { Building2, Inbox, MessageCircle, Plane } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useChats } from "@/features/chat/data";
import { cn } from "@/lib/cn";
import { SkipLink, Wordmark } from "./shell";
import { NoticeLink } from "./user-shell";

const ITEMS = [
  { href: "/vendor/requests", label: "Requests", icon: Inbox },
  { href: "/vendor/trips", label: "Trips", icon: Plane },
  { href: "/vendor/messages", label: "Messages", icon: MessageCircle },
  { href: "/vendor/profile", label: "Profile", icon: Building2 },
];

/** One top bar, four labelled items, no sidebar. */
export function VendorShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const unread = useChats().data?.items.reduce((n, c) => n + c.unread, 0) ?? 0;
  return (
    <div className="compact flex min-h-dvh flex-col">
      <SkipLink />
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-6 px-4">
          <Wordmark href="/vendor/requests" className="h-14" />
          <nav
            aria-label="Main"
            className="max-md:order-last max-md:-mx-4 max-md:w-screen max-md:border-t max-md:border-line"
          >
            <ul className="flex md:gap-1">
              {ITEMS.map(({ href, label, icon: Icon }) => {
                const on = path.startsWith(href);
                return (
                  <li key={href} className="max-md:flex-1">
                    <Link
                      href={href}
                      aria-current={on ? "page" : undefined}
                      className={cn(
                        "flex min-h-12 items-center justify-center gap-2 border-b-2 text-small font-semibold max-md:min-h-14 max-md:flex-col max-md:gap-0.5 max-md:text-caption md:min-h-14 md:px-4",
                        on ? "border-brand text-brand" : "border-transparent text-muted hover:text-brand",
                      )}
                    >
                      <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                      <span>
                        {label}
                        {href === "/vendor/messages" && unread > 0 && (
                          <span className="tabular ml-1.5 rounded-pill bg-brand px-1.5 text-caption text-surface">
                            {unread}
                            <span className="sr-only"> unread</span>
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <NoticeLink href="/vendor/notifications" />
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 md:py-8">
        {children}
      </main>
    </div>
  );
}
