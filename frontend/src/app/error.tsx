"use client";

import { Button } from "@/components/ui/button";

export default function PageError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main id="main" className="mx-auto grid max-w-md justify-items-center gap-4 px-4 py-20 text-center">
      <h1 className="display text-h2">Something went wrong</h1>
      <p className="text-muted">
        We could not show this page. Check your connection and try again.
        {error.digest && ` (Ref ${error.digest.slice(0, 4).toUpperCase()})`}
      </p>
      <Button kind="primary" onClick={retry}>
        Try again
      </Button>
    </main>
  );
}
