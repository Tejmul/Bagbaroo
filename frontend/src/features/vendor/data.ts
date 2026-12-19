"use client";

import { useQuery } from "@tanstack/react-query";
import { api, take } from "@/lib/api/client";

export const useRequests = () =>
  useQuery({ queryKey: ["requests"], queryFn: () => take(api.GET("/api/v1/vendor/requests")) });
export const useRequest = (id: string) =>
  useQuery({
    queryKey: ["requests", id],
    queryFn: () => take(api.GET("/api/v1/vendor/requests/{id}", { params: { path: { id } } })),
  });
export const useMyQuotation = (id: string) =>
  useQuery({
    queryKey: ["requests", id, "quotation"],
    queryFn: () => take(api.GET("/api/v1/vendor/requests/{id}/quotation", { params: { path: { id } } })),
  });
export const useVendorTrips = () =>
  useQuery({ queryKey: ["vendor-bookings"], queryFn: () => take(api.GET("/api/v1/vendor/bookings")) });
export const useVendorTrip = (id: string) =>
  useQuery({
    queryKey: ["vendor-bookings", id],
    queryFn: () => take(api.GET("/api/v1/vendor/bookings/{id}", { params: { path: { id } } })),
  });
export const useCompany = () =>
  useQuery({ queryKey: ["company"], queryFn: () => take(api.GET("/api/v1/vendor/profile")) });
