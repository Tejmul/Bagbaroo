"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { UserTrip } from "./status";

/** On My trips and on the draft's own page: asks first, because what was filled in is gone afterwards. */
export function DeleteDraft({ trip, className, onDone }: { trip: UserTrip; className?: string; onDone?: () => void }) {
  const client = useQueryClient();
  const [asking, setAsking] = useState(false);
  const remove = useAction(
    () => take(api.POST("/api/v1/me/trip-requests/{id}/cancel", { params: { path: { id: trip.id } } })),
    {
      done: "Draft deleted",
      onDone: () => {
        // Only the list: the draft itself is no longer there to be read again.
        void client.invalidateQueries({ queryKey: ["trips"], exact: true });
        setAsking(false);
        onDone?.();
      },
    },
  );
  const place = trip.destination?.name;
  return (
    <>
      <Button
        kind="danger"
        className={className}
        aria-label={`Delete draft: ${place ?? trip.reference}`}
        onClick={() => setAsking(true)}
      >
        Delete draft
      </Button>
      <ConfirmDialog
        open={asking}
        danger
        onClose={() => setAsking(false)}
        title="Delete this draft?"
        action="Delete draft"
        busy={remove.isPending}
        onConfirm={() => remove.mutate()}
      >
        <p>What you have filled in{place && ` for ${place}`} is deleted.</p>
      </ConfirmDialog>
    </>
  );
}
