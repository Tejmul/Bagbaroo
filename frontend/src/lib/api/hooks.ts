"use client";

import { useMutation, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { toast } from "@/components/ui/toast";
import { asApiError, type ApiError } from "./error";

interface Options<T> {
  /** Lists and details this changes. */
  refresh?: QueryKey[];
  done?: string | ((result: T) => string);
  onDone?: (result: T) => void;
  /** Return true when the page has shown the error itself. */
  onError?: (error: ApiError) => boolean | void;
}

/** A button press that changes something: no double presses, a toast on failure, fresh data afterwards. */
export function useAction<T, V = void>(run: (input: V) => Promise<T>, o: Options<T> = {}) {
  const client = useQueryClient();
  return useMutation<T, unknown, V>({
    mutationFn: run,
    onSuccess: async (result) => {
      await Promise.all((o.refresh ?? []).map((queryKey) => client.invalidateQueries({ queryKey })));
      if (o.done) toast(typeof o.done === "string" ? o.done : o.done(result));
      o.onDone?.(result);
    },
    onError: (e) => {
      const error = asApiError(e);
      // Someone else moved it on: show the page as it is now.
      if (error.status === 409) for (const queryKey of o.refresh ?? []) void client.invalidateQueries({ queryKey });
      if (!o.onError?.(error)) toast(error.message, "error", error.reference);
    },
  });
}
