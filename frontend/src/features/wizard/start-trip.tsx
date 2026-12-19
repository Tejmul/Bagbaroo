"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ErrorState, Loading } from "@/components/ui/states";
import { api, take } from "@/lib/api/client";
import { stepPath } from "./data";

/** From a destination or package page: the draft begins with that choice made, at step 3. */
export function StartTrip() {
  const router = useRouter();
  const search = useSearchParams();
  const started = useRef(false);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const destinationId = search.get("destination") ?? undefined;
    const packageId = search.get("package") ?? undefined;
    if (!destinationId) return router.replace("/plan/1");
    take(api.POST("/api/v1/me/trip-requests", { body: { destinationId, packageId } })).then(
      (trip) => router.replace(stepPath(3, trip.id)),
      setError,
    );
  }, [router, search]);
  return <div className="mx-auto max-w-[560px] px-4 py-20">{error ? <ErrorState error={error} /> : <Loading />}</div>;
}
