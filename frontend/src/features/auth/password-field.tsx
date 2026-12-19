"use client";

import { useState, type ComponentProps } from "react";
import { Field, inputStyle } from "@/components/ui/field";

export function PasswordField({
  label,
  hint,
  error,
  ...input
}: { label: string; hint?: string; error?: string } & Omit<ComponentProps<"input">, "type">) {
  const [shown, setShown] = useState(false);
  return (
    <Field label={label} hint={hint} error={error}>
      {(a) => (
        <div className="flex gap-2">
          <input {...input} {...a} type={shown ? "text" : "password"} maxLength={200} className={inputStyle} />
          <button
            type="button"
            aria-pressed={shown}
            aria-label={`${shown ? "Hide" : "Show"} ${label.toLowerCase()}`}
            onClick={() => setShown(!shown)}
            className="min-h-(--control-height) shrink-0 rounded-control px-3 font-semibold text-brand hover:bg-brand-tint"
          >
            {shown ? "Hide" : "Show"}
          </button>
        </div>
      )}
    </Field>
  );
}
