"use client";

import {
  CalendarCheck,
  ClipboardList,
  FileText,
  History,
  Inbox,
  LogOut,
  MapPinned,
  Megaphone,
  Menu,
  MessageCircle,
  Package,
  Settings,
  Store,
  Users,
  X,
  Bell,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useChats } from "@/features/chat/data";
import { useUnreadNotices } from "@/features/notifications/data";
import { useApplications, useToday } from "@/features/admin/data";
import { useAction } from "@/lib/api/hooks";
import { signOut } from "@/lib/auth/session";
import { cn } from "@/lib/cn";
import { SkipLink, Wordmark } from "./shell";

interface Item {
  href: string;
  label: string;
  icon: LucideIcon;
  count?: number;
}

/** Laptop first: a dark sidebar with counts of "Your move" items. It becomes a menu on a phone. */
export function AdminShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const shown = open === path;
  const today = useToday().data;
  const unread = useChats().data?.items.reduce((n, c) => n + c.unread, 0) ?? 0;
  const groups: Item[][] = [
    [
      { href: "/admin", label: "Today", icon: CalendarCheck, count: today?.queue.length },
      {
        href: "/admin/requests",
        label: "Requests",
        icon: Inbox,
        count: today?.queue.filter((q) => q.requestId && !q.bookingId).length,
      },
      { href: "/admin/bookings", label: "Bookings", icon: ClipboardList, count: today?.counts.toConfirm },
      { href: "/admin/messages", label: "Messages", icon: MessageCircle, count: unread },
      { href: "/admin/notifications", label: "Notifications", icon: Bell, count: useUnreadNotices() },
    ],
    [
      { href: "/admin/packages", label: "Packages", icon: Package },
      { href: "/admin/destinations", label: "Destinations", icon: MapPinned },
      { href: "/admin/promotions", label: "Promotions", icon: Megaphone },
    ],
    [
      { href: "/admin/users", label: "Users", icon: Users },
      { href: "/admin/vendors", label: "Vendors", icon: Store, count: useApplications().data?.items.length },
    ],
    [
      { href: "/admin/template", label: "Template", icon: FileText },
      { href: "/admin/settings", label: "Settings", icon: Settings },
      { href: "/admin/activity", label: "Activity", icon: History },
    ],
  ];
  const leave = useAction(signOut);
  return (
    <div className="compact min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <SkipLink />
      <div className="on-dark bg-brand-deep text-surface lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto">
        <div className="flex h-14 items-center justify-between px-4">
          <Wordmark href="/admin" className="text-surface" />
          <button
            type="button"
            aria-expanded={shown}
            onClick={() => setOpen(shown ? null : path)}
            className="inline-flex min-h-11 items-center gap-2 px-2 font-semibold lg:hidden"
          >
            {shown ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
            Menu
          </button>
        </div>
        <nav aria-label="Main" className={cn("px-2 pb-4 lg:flex lg:flex-1 lg:flex-col", !shown && "max-lg:hidden")}>
          {groups.map((items, i) => (
            <ul key={i} className={cn("grid gap-0.5 py-2", i > 0 && "border-t border-surface/20")}>
              {items.map(({ href, label, icon: Icon, count }) => {
                const on = href === "/admin" ? path === href : path.startsWith(href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={on ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-control px-3 text-small font-semibold lg:min-h-10",
                        on ? "bg-surface/15 text-surface" : "text-surface/70 hover:bg-surface/10 hover:text-surface",
                      )}
                    >
                      <Icon className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />
                      <span className="flex-1">{label}</span>
                      {!!count && <span className="tabular text-primary-action">{count}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ))}
          <button
            type="button"
            onClick={() => leave.mutate()}
            disabled={leave.isPending}
            className="mt-auto flex min-h-11 items-center gap-3 rounded-control px-3 text-small font-semibold hover:bg-surface/15"
          >
            <LogOut className="size-5" strokeWidth={1.75} aria-hidden />
            Sign out
          </button>
        </nav>
      </div>
      <main id="main" className="min-w-0 px-4 py-6 md:px-8">
        <div className="mx-auto max-w-[1200px]">{children}</div>
      </main>
    </div>
  );
}
