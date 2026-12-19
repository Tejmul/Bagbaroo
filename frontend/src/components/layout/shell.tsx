import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { BUSINESS } from "@/lib/config";

export const SkipLink = () => (
  <a
    href="#main"
    className="sr-only z-50 rounded-control bg-brand px-4 py-3 font-semibold text-surface focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
  >
    Skip to the page
  </a>
);

/** A name set in type until the logo is designed. */
export const Wordmark = ({ href, className }: { href: string; className?: string }) => (
  <Link
    href={href}
    className={cn(
      "display-caps inline-flex min-h-11 shrink-0 items-center whitespace-nowrap text-[1.125rem] tracking-[0.12em] text-ink md:text-[1.375rem] md:tracking-[0.14em]",
      className,
    )}
  >
    {BUSINESS}
  </Link>
);

export function PageHeader({
  title,
  back,
  children,
  note,
}: {
  title: ReactNode;
  back?: ReactNode;
  children?: ReactNode;
  note?: ReactNode;
}) {
  return (
    <header className="mb-6 grid gap-1">
      {back}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid min-w-0 gap-1">
          <h1 className="display text-h2 md:text-h1">{title}</h1>
          {note && <p className="text-muted">{note}</p>}
        </div>
        {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </header>
  );
}
