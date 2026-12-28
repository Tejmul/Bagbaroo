"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearErrors, toast } from "@/components/ui/toast";
import type { UserTrip } from "@/features/trips/status";
import { api, take } from "@/lib/api/client";
import { asApiError, type ApiError } from "@/lib/api/error";
import type { Dto } from "@/lib/api/types";

export const STEPS = 11;
export type Draft = UserTrip;
export type TripPatch = Dto<"UpdateTripRequestDto">;

/**
 * What the server cannot store yet: children's ages until their names are known, and the plan until it is sent.
 * Kept in memory for as long as the page is open.
 */
interface Notes {
  childAges?: number[];
  plan?: "basic" | "specification";
  message?: string;
}
const notes = new Map<string, Notes>();
export const notesFor = (tripId: string): Notes => notes.get(tripId) ?? {};
export const note = (tripId: string, patch: Notes) => void notes.set(tripId, { ...notesFor(tripId), ...patch });
export const forgetNotes = (tripId: string) => void notes.delete(tripId);

export const stepPath = (step: number, tripId: string) => `/plan/${step}?trip=${tripId}`;

/**
 * Continue: save this step, then go to the next. Without a connection the answer stays on the page
 * and is saved as soon as the connection is back.
 */
export function useSaveStep(step: number) {
  const client = useQueryClient();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [again, setAgain] = useState<(() => void) | null>(null);

  useEffect(() => {
    if (!again) return;
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [again]);

  /** An answer was changed, so what was said about the old one no longer holds. */
  const clear = () => {
    setErrors({});
    clearErrors();
  };
  // A message about this step does not follow the person to another one.
  useEffect(() => clearErrors, []);

  const run = async (work: () => Promise<Draft>) => {
    setBusy(true);
    clear();
    setAgain(null);
    try {
      const trip = await work();
      client.setQueryData(["trips", trip.id], trip);
      void client.invalidateQueries({ queryKey: ["trips"], exact: true });
      router.push(stepPath(step + 1, trip.id));
    } catch (e) {
      const error: ApiError = asApiError(e);
      if (error.code === "OFFLINE") setAgain(() => () => void run(work));
      setErrors(error.fields);
      toast(
        error.code === "OFFLINE" ? "You are offline. We will save this step when you are back." : error.message,
        "error",
        error.reference,
      );
    } finally {
      setBusy(false);
    }
  };
  const patch = (id: string, body: TripPatch) => run(() => patchTrip(id, { ...body, wizardStep: step + 1 }));
  return { busy, errors, clear, run, patch };
}
export const patchTrip = (id: string, body: TripPatch) =>
  take(api.PATCH("/api/v1/me/trip-requests/{id}", { params: { path: { id } }, body }));
