"use client";

import { useQuery } from "@tanstack/react-query";
import { api, take } from "@/lib/api/client";
import { useSession } from "@/lib/auth/session";

export const useIsRole = (role: "user" | "vendor" | "admin") => useSession().profile?.role === role;

export function useTrips() {
  return useQuery({
    queryKey: ["trips"],
    enabled: useIsRole("user"),
    queryFn: () => take(api.GET("/api/v1/me/trip-requests")),
  });
}
export const useTrip = (id: string) =>
  useQuery({
    queryKey: ["trips", id],
    enabled: !!id,
    queryFn: () => take(api.GET("/api/v1/me/trip-requests/{id}", { params: { path: { id } } })),
  });
export const useTripQuotation = (id: string) =>
  useQuery({
    queryKey: ["trips", id, "quotation"],
    queryFn: () => take(api.GET("/api/v1/me/trip-requests/{id}/quotation", { params: { path: { id } } })),
  });
export const useMyBooking = (id: string | undefined) =>
  useQuery({
    queryKey: ["bookings", id],
    enabled: !!id,
    queryFn: () => take(api.GET("/api/v1/me/bookings/{id}", { params: { path: { id: id! } } })),
  });
export const useMe = () =>
  useQuery({ queryKey: ["me"], enabled: useIsRole("user"), queryFn: () => take(api.GET("/api/v1/me")) });
