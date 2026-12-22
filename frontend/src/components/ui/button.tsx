"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Four kinds, no others (DESIGN.md section 5). `primary` appears at most once on a screen. */
const styles = cva(
  "inline-flex min-h-(--control-height) select-none items-center justify-center gap-2 rounded-control border px-6 py-2 text-center text-small font-semibold leading-tight tracking-[0.01em] transition-[color,background-color,border-color,scale] duration-200 enabled:active:scale-[0.98] [a&]:active:scale-[0.98] disabled:opacity-50 aria-disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      kind: {
        primary:
          "border-primary-action bg-primary-action text-ink enabled:hover:border-primary-action-edge enabled:hover:bg-primary-action-edge [a&]:hover:border-primary-action-edge [a&]:hover:bg-primary-action-edge",
        secondary:
          "border-brand/45 bg-surface text-brand enabled:hover:border-brand enabled:hover:bg-brand-tint [a&]:hover:border-brand [a&]:hover:bg-brand-tint",
        quiet: "border-transparent bg-transparent px-3 text-brand enabled:hover:bg-brand-tint [a&]:hover:bg-brand-tint",
        danger: "border-danger/60 bg-surface text-danger enabled:hover:border-danger enabled:hover:bg-danger-tint",
        /** Only inside the confirmation dialog of a danger button. */
        dangerConfirm: "border-danger bg-danger text-surface enabled:hover:bg-danger/90",
        /** The secondary button, on a photograph or a dark section. */
        light: "border-surface/70 bg-transparent text-surface [a&]:hover:bg-surface [a&]:hover:text-ink",
      },
      wide: { true: "w-full", false: "" },
    },
    defaultVariants: { kind: "secondary", wide: false },
  },
);
type Kind = VariantProps<typeof styles>;

export function Button({
  kind,
  wide,
  busy = false,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: ComponentProps<"button"> & Kind & { busy?: boolean }) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={cn(styles({ kind, wide }), className)}
      {...rest}
    >
      {busy && <LoaderCircle className="animate-spin" strokeWidth={1.75} aria-hidden />}
      {children}
    </button>
  );
}

export function ButtonLink({ kind, wide, className, ...rest }: ComponentProps<typeof Link> & Kind) {
  return <Link className={cn(styles({ kind, wide }), className)} {...rest} />;
}

/** A disabled button always says why, in the line above it. */
export function Why({ show, children }: { show: boolean; children: ReactNode }) {
  return (
    <p role="status" className="text-small text-muted empty:hidden">
      {show ? children : null}
    </p>
  );
}
