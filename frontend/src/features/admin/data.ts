"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useIsRole } from "@/features/trips/data";
import { api, take } from "@/lib/api/client";
import type { Dto } from "@/lib/api/types";

/** Everything the admin's pages read. Each key starts with what changes it. */
export const useToday = () =>
  useQuery({
    queryKey: ["admin-trips", "today"],
    enabled: useIsRole("admin"),
    refetchInterval: 60_000,
    queryFn: () => take(api.GET("/api/v1/admin/today")),
  });

const pages = {
  initialPageParam: undefined as string | undefined,
  getNextPageParam: (page: { nextCursor: string | null }) => page.nextCursor ?? undefined,
};
type TripQuery = { status?: Dto<"AdminTripRequestDto">["status"]; destinationId?: string; q?: string };
export const useAdminTrips = (query: TripQuery) =>
  useInfiniteQuery({
    ...pages,
    queryKey: ["admin-trips", "list", query],
    queryFn: ({ pageParam }) =>
      take(api.GET("/api/v1/admin/trip-requests", { params: { query: { ...query, cursor: pageParam } } })),
  });
export const useAdminTrip = (id: string) =>
  useQuery({
    queryKey: ["admin-trips", id],
    queryFn: () => take(api.GET("/api/v1/admin/trip-requests/{id}", { params: { path: { id } } })),
  });
export const useVendorQuotations = (id: string) =>
  useQuery({
    queryKey: ["admin-trips", id, "vendor-quotations"],
    queryFn: () => take(api.GET("/api/v1/admin/trip-requests/{id}/vendor-quotations", { params: { path: { id } } })),
  });
export const useFinalQuotation = (id: string) =>
  useQuery({
    queryKey: ["admin-trips", id, "final"],
    queryFn: () => take(api.GET("/api/v1/admin/trip-requests/{id}/final-quotation", { params: { path: { id } } })),
  });

type BookingQuery = {
  status?: Dto<"AdminBookingDto">["status"];
  paymentStatus?: Dto<"AdminBookingDto">["paymentStatus"];
};
export const useAdminBookings = (query: BookingQuery) =>
  useInfiniteQuery({
    ...pages,
    queryKey: ["admin-bookings", "list", query],
    queryFn: ({ pageParam }) =>
      take(api.GET("/api/v1/admin/bookings", { params: { query: { ...query, cursor: pageParam } } })),
  });
export const useAdminBooking = (id: string) =>
  useQuery({
    queryKey: ["admin-bookings", id],
    queryFn: () => take(api.GET("/api/v1/admin/bookings/{id}", { params: { path: { id } } })),
  });

export const useAlerts = (resolved: boolean) =>
  useQuery({
    queryKey: ["alerts", resolved],
    queryFn: () =>
      take(api.GET("/api/v1/admin/chat-alerts", { params: { query: { resolved: resolved ? "true" : "false" } } })),
  });

export const useAdminUsers = (q: string) =>
  useInfiniteQuery({
    ...pages,
    queryKey: ["admin-users", "list", q],
    queryFn: ({ pageParam }) =>
      take(api.GET("/api/v1/admin/users", { params: { query: { q: q || undefined, cursor: pageParam } } })),
  });
export const useAdminUser = (id: string) =>
  useQuery({
    queryKey: ["admin-users", id],
    queryFn: () => take(api.GET("/api/v1/admin/users/{id}", { params: { path: { id } } })),
  });

export const useVendors = (status?: "pending" | "active" | "suspended") =>
  useQuery({
    queryKey: ["vendors", status ?? "all"],
    queryFn: () => take(api.GET("/api/v1/admin/vendors", { params: { query: { status, limit: 100 } } })),
  });
export const useVendor = (id: string) =>
  useQuery({
    queryKey: ["vendors", "one", id],
    queryFn: () => take(api.GET("/api/v1/admin/vendors/{id}", { params: { path: { id } } })),
  });
export const useInvitations = () =>
  useQuery({ queryKey: ["vendors", "invitations"], queryFn: () => take(api.GET("/api/v1/admin/vendors/invitations")) });
export const useApplications = () =>
  useQuery({
    queryKey: ["vendors", "applications"],
    enabled: useIsRole("admin"),
    queryFn: () => take(api.GET("/api/v1/admin/partner-applications", { params: { query: { status: "new" } } })),
  });

export const useDestinations = () =>
  useQuery({ queryKey: ["admin-destinations"], queryFn: () => take(api.GET("/api/v1/admin/destinations")) });
export const useDestination = (id: string) =>
  useQuery({
    queryKey: ["admin-destinations", id],
    queryFn: () => take(api.GET("/api/v1/admin/destinations/{id}", { params: { path: { id } } })),
  });
export const useCalendar = (id: string, month: string) =>
  useQuery({
    queryKey: ["admin-destinations", id, "calendar", month],
    queryFn: () =>
      take(api.GET("/api/v1/admin/destinations/{id}/calendar", { params: { path: { id }, query: { month } } })),
  });
export const usePackages = () =>
  useQuery({ queryKey: ["admin-packages"], queryFn: () => take(api.GET("/api/v1/admin/packages")) });
export const usePackage = (id: string) =>
  useQuery({
    queryKey: ["admin-packages", id],
    queryFn: () => take(api.GET("/api/v1/admin/packages/{id}", { params: { path: { id } } })),
  });
export const usePromotions = () =>
  useQuery({ queryKey: ["admin-promotions"], queryFn: () => take(api.GET("/api/v1/admin/promotions")) });

export const useTemplate = () =>
  useQuery({ queryKey: ["template"], queryFn: () => take(api.GET("/api/v1/admin/quotation-template")) });
export const useSettings = () =>
  useQuery({ queryKey: ["settings"], queryFn: () => take(api.GET("/api/v1/admin/settings")) });
export const useAudit = (entity: string) =>
  useInfiniteQuery({
    ...pages,
    queryKey: ["audit", entity],
    queryFn: ({ pageParam }) =>
      take(
        api.GET("/api/v1/admin/audit-log", { params: { query: { entity: entity || undefined, cursor: pageParam } } }),
      ),
  });
