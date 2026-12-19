"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChoiceTiles } from "@/components/ui/choice-tile";
import { Photo } from "@/components/ui/photo";
import { SearchBox } from "@/components/ui/search";
import { EmptyState, Loaded, Skeleton } from "@/components/ui/states";
import { api, take } from "@/lib/api/client";
import { patchTrip, useSaveStep, type Draft } from "./data";
import { StepFrame } from "./frame";

type Scope = "domestic" | "international";
const isScope = (s: string | null): s is Scope => s === "domestic" || s === "international";

export function StepScope({ trip, scope }: { trip?: Draft; scope: string | null }) {
  const router = useRouter();
  const [value, setValue] = useState<Scope | null>(isScope(scope) ? scope : (trip?.destination?.scope ?? null));
  return (
    <StepFrame
      step={1}
      tripId={trip?.id}
      title="Is it a domestic or an international trip?"
      missing={value ? "" : "Choose one to continue."}
      onContinue={() => router.push(`/plan/2?scope=${value}${trip ? `&trip=${trip.id}` : ""}`)}
    >
      <ChoiceTiles
        legend="Domestic or international"
        value={value}
        onChange={setValue}
        choices={[
          { value: "domestic", title: "Domestic", text: "Within India" },
          { value: "international", title: "International", text: "To another country" },
        ]}
      />
    </StepFrame>
  );
}

export function StepDestination({ trip, scope: fromAddress }: { trip?: Draft; scope: string | null }) {
  const scope = isScope(fromAddress) ? fromAddress : (trip?.destination?.scope ?? "domestic");
  const [value, setValue] = useState<string | null>(trip?.destination?.scope === scope ? trip.destination.id : null);
  const [find, setFind] = useState("");
  const list = useQuery({
    queryKey: ["destinations", scope],
    queryFn: () => take(api.GET("/api/v1/public/destinations", { params: { query: { scope } } })),
  });
  const save = useSaveStep(2);
  const go = () =>
    save.run(async () => {
      if (trip) return patchTrip(trip.id, { destinationId: value!, wizardStep: 3 });
      const made = await take(api.POST("/api/v1/me/trip-requests", { body: { destinationId: value! } }));
      return patchTrip(made.id, { wizardStep: 3 });
    });
  return (
    <StepFrame
      step={2}
      tripId={trip?.id}
      title="Where would you like to go?"
      busy={save.busy}
      missing={value ? "" : "Choose a destination to continue."}
      onContinue={() => void go()}
    >
      <Loaded
        query={list}
        skeleton={
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
          </div>
        }
      >
        {({ items }) => {
          const shown = items.filter((d) => `${d.name} ${d.country}`.toLowerCase().includes(find.toLowerCase()));
          return (
            <>
              {items.length > 8 && <SearchBox label="Search destinations" onSearch={setFind} />}
              {shown.length ? (
                <ChoiceTiles
                  legend="Destination"
                  className="grid-cols-2"
                  value={value}
                  onChange={setValue}
                  choices={shown.map((d) => ({
                    value: d.id,
                    title: d.name,
                    text: d.country,
                    picture: <Photo src={d.imageUrl} alt="" width={400} height={300} className="aspect-4/3 w-full" />,
                  }))}
                />
              ) : (
                <EmptyState>
                  {find
                    ? "No destination matches your search."
                    : "No destinations here yet. Go back and look at the other kind of trip."}
                </EmptyState>
              )}
            </>
          );
        }}
      </Loaded>
    </StepFrame>
  );
}
