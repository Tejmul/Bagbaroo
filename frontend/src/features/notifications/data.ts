"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { api, take } from "@/lib/api/client";
import type { Dto, Role } from "@/lib/api/types";
import { useSession } from "@/lib/auth/session";

export function useNotices() {
  const { profile } = useSession();
  return useInfiniteQuery({
    queryKey: ["notifications"],
    enabled: !!profile,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => take(api.GET("/api/v1/notifications", { params: { query: { cursor: pageParam } } })),
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
}
export const useUnreadNotices = () => useNotices().data?.pages[0]?.unread ?? 0;

/** Where a notification leads, for each role. */
export function noticeLink(role: Role, target: Dto<"NotificationDto">["target"]): string | null {
  if (!target) return null;
  const { kind, id } = target;
  const paths: Record<Role, Partial<Record<typeof kind, string>>> = {
    user: { request: `/trips/${id}`, chat: `/messages/${id}` },
    vendor: { request: `/vendor/requests/${id}`, booking: `/vendor/trips/${id}`, chat: `/vendor/messages/${id}` },
    admin: {
      request: `/admin/requests/${id}`,
      booking: `/admin/bookings/${id}`,
      chat: `/admin/messages/${id}`,
      vendor: `/admin/vendors/${id}`,
      application: "/admin/vendors?tab=applications",
      alert: "/admin/messages?tab=alerts",
    },
  };
  return paths[role][kind] ?? null;
}
