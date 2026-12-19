"use client";

import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { asApiError } from "@/lib/api/error";
import { useSession } from "@/lib/auth/session";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/api/types";
import { Button, ButtonLink } from "./button";

/** Grey blocks in the shape of the content. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("h-24 animate-pulse rounded-card bg-line/70", className)} />;
}
export function Loading({ children }: { children?: ReactNode }) {
  return (
    <div role="status" className="grid gap-3">
      <span className="sr-only">Loading</span>
      {children ?? (
        <>
          <Skeleton className="h-10 w-1/2" />
          <Skeleton />
          <Skeleton />
        </>
      )}
    </div>
  );
}

/** Photograph tiles that are still loading. */
export function TilesSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div role="status" className={cn("grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4", className)}>
      <span className="sr-only">Loading</span>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="aspect-3/4 h-auto" />
      ))}
    </div>
  );
}
/** Cards with a photograph and two lines of words. */
export function CardsSkeleton({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div role="status" className={cn("grid gap-x-5 gap-y-10 md:grid-cols-2 lg:grid-cols-3", className)}>
      <span className="sr-only">Loading</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="grid gap-3">
          <Skeleton className="aspect-3/2 h-auto" />
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ))}
    </div>
  );
}
/** The rows of a table or a list. */
export function RowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" className="grid gap-2">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-14" />
      ))}
    </div>
  );
}

/** One sentence and the button that fixes it. */
export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-4 rounded-card border border-line bg-surface px-6 py-14 text-center">
      <p className="max-w-sm text-body text-waiting">{children}</p>
      {action}
    </div>
  );
}

/** What went wrong, what to do, and a code to read out. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const e = asApiError(error);
  if (e.missing) return <NotFoundState />;
  return (
    <div
      role="alert"
      className="grid justify-items-center gap-4 rounded-card border border-danger/40 bg-surface px-6 py-10 text-center"
    >
      <CircleAlert className="size-8 text-danger" strokeWidth={1.75} aria-hidden />
      <p className="max-w-sm">
        {e.message}
        {e.reference && <span className="text-muted"> (Ref {e.reference})</span>}
      </p>
      {onRetry && <Button onClick={onRetry}>Try again</Button>}
    </div>
  );
}

const BACK: Record<Role, [string, string]> = {
  user: ["/trips", "Go to my trips"],
  vendor: ["/vendor/requests", "Go to requests"],
  admin: ["/admin", "Go to Today"],
};

/** The same page for "does not exist" and "is not yours", so nothing is revealed. */
export function NotFoundState() {
  const { profile } = useSession();
  const [href, label] = profile ? BACK[profile.role] : ["/", "Go to home"];
  return (
    <div className="mx-auto grid max-w-md justify-items-center gap-4 px-4 py-20 text-center">
      <h1 className="display text-h2">We could not find that page.</h1>
      <p className="text-muted">The link may be old, or the page may have moved.</p>
      <ButtonLink kind="primary" href={href}>
        {label}
      </ButtonLink>
    </div>
  );
}

interface QueryLike<T> {
  data: T | undefined;
  error: unknown;
  refetch: () => unknown;
}
/** Loading, error and content for anything fetched, decided in one place. */
export function Loaded<T>({
  query,
  skeleton,
  children,
}: {
  query: QueryLike<T>;
  skeleton?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  return <Loading>{skeleton}</Loading>;
}
