import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/ui/logo";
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

/** The logo: the mark in its own colours, and the name set in type beside it. `light` turns only the name white, for photographs and dark sections. */
export const Wordmark = ({
  href,
  className,
  tone = "colour",
}: {
  href: string;
  className?: string;
  tone?: "colour" | "light";
}) => (
  <Link
    href={href}
    className={cn(
      "inline-flex min-h-11 shrink-0 items-center gap-2.5 whitespace-nowrap text-ink",
      tone === "light" && "text-surface",
      className,
    )}
  >
    <LogoMark className="h-8 md:h-9" />
    <span className="text-[1.0625rem] font-extrabold uppercase leading-none tracking-[0.07em] md:text-[1.1875rem]">
      {BUSINESS}
    </span>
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
