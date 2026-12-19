"use client";

import { CircleAlert } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export const inputStyle =
  "block w-full min-h-(--control-height) rounded-control border border-muted/60 bg-surface px-3 py-2 text-body text-ink placeholder:text-muted disabled:bg-waiting-tint disabled:text-waiting aria-invalid:border-danger";

interface FieldProps {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: (props: { id: string; "aria-describedby"?: string; "aria-invalid"?: true }) => ReactNode;
}

/** A visible label above, help below it, and the error in words under the input. */
export function Field({ label, hint, error, className, children }: FieldProps) {
  const id = useId();
  const described = [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ");
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-small text-muted">
          {hint}
        </p>
      )}
      {children({ id, "aria-describedby": described || undefined, "aria-invalid": error ? true : undefined })}
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

export function FieldError({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-small text-danger">
      <CircleAlert className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden />
      {children}
    </p>
  );
}

type Common = Omit<FieldProps, "children" | "className">;

export function TextField({ label, hint, error, className, ...input }: Common & ComponentProps<"input">) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(a) => <input {...input} {...a} className={inputStyle} />}
    </Field>
  );
}
export function TextArea({ label, hint, error, className, rows = 4, ...input }: Common & ComponentProps<"textarea">) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(a) => <textarea rows={rows} {...input} {...a} className={cn(inputStyle, "resize-y")} />}
    </Field>
  );
}
/** Only for long lists: country code, time zone, currency. */
export function SelectField({ label, hint, error, className, children, ...select }: Common & ComponentProps<"select">) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(a) => (
        <select {...select} {...a} className={inputStyle}>
          {children}
        </select>
      )}
    </Field>
  );
}

export function Checkbox({
  label,
  hint,
  className,
  ...input
}: { label: ReactNode; hint?: ReactNode } & Omit<ComponentProps<"input">, "type">) {
  return (
    <label className={cn("flex min-h-11 items-start gap-3 py-2", className)}>
      <input type="checkbox" className="mt-0.5 size-6 shrink-0 accent-brand" {...input} />
      <span>
        <span>{label}</span>
        {hint && <span className="block text-small text-muted">{hint}</span>}
      </span>
    </label>
  );
}
