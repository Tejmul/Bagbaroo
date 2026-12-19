"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";

/** The browser's own dialog: it traps focus, closes on Escape and makes the page behind it inert. */
export function Dialog({
  open,
  onClose,
  title,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (open && dialog && !dialog.open) dialog.showModal();
  }, [open]);
  if (!open) return null;
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className={cn(
        "m-auto max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100vw-2rem))] animate-enter overflow-y-auto rounded-card bg-surface p-5 text-ink shadow-float md:p-6",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={id} className="text-h3 font-semibold">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-control text-muted hover:bg-page"
        >
          <X className="size-5" strokeWidth={1.75} aria-hidden />
        </button>
      </div>
      <div className="mt-2 grid gap-4">{children}</div>
    </dialog>
  );
}

interface ConfirmProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** One sentence: what will happen. */
  children: ReactNode;
  action: string;
  danger?: boolean;
  busy?: boolean;
  disabled?: boolean;
  onConfirm: () => void;
}

/** Asked before anything that cannot be undone. The action is on the right, "Go back" on the left. */
export function ConfirmDialog({
  open,
  onClose,
  title,
  children,
  action,
  danger,
  busy,
  disabled,
  onConfirm,
}: ConfirmProps) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className="grid gap-4 text-body">{children}</div>
      <div className="mt-2 flex gap-3 [&>*]:flex-1">
        <Button onClick={onClose} disabled={busy}>
          Go back
        </Button>
        <Button kind={danger ? "dangerConfirm" : "primary"} busy={busy} disabled={disabled} onClick={onConfirm}>
          {action}
        </Button>
      </div>
    </Dialog>
  );
}
