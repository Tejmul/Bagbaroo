"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Toaster } from "@/components/ui/toast";
import { useRealtime } from "@/features/chat/realtime";
import { ApiError } from "@/lib/api/error";
import { onPersonChange, restoreSession } from "@/lib/auth/session";

const newClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        // A refusal is an answer; only lost connections and server trouble are worth another try.
        retry: (count, error) =>
          count < 2 && (!(error instanceof ApiError) || error.status === 0 || error.status >= 500),
      },
    },
  });

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(newClient);
  useEffect(restoreSession, []);
  return (
    <QueryClientProvider client={client}>
      <SessionWatch client={client} />
      <OfflineBar />
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}

/** Drops everything fetched for one person when they leave, and keeps the live connection. */
function SessionWatch({ client }: { client: QueryClient }) {
  useEffect(() => onPersonChange(() => client.clear()), [client]);
  useRealtime();
  return null;
}

const watchConnection = (f: () => void) => {
  window.addEventListener("online", f);
  window.addEventListener("offline", f);
  return () => {
    window.removeEventListener("online", f);
    window.removeEventListener("offline", f);
  };
};
function OfflineBar() {
  const online = useSyncExternalStore(
    watchConnection,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <p role="status" className="sticky top-0 z-40 bg-waiting px-4 py-1.5 text-center text-small text-surface">
      You are offline. Keep this page open and we will save your work when you are back.
    </p>
  );
}
