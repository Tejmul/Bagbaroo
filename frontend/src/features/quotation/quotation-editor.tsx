"use client";

import { Plus, X } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { FieldError, inputStyle } from "@/components/ui/field";
import type { Dto } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { rupees } from "@/lib/format";
import type { Content } from "./quotation-document";
import { RichTextEditor } from "./rich-text-editor";

type Row = Dto<"CostRowDto">;

export const contentTotal = (c: Content) =>
  c.sections.reduce((sum, s) => sum + (s.rows ?? []).reduce((n, r) => n + r.amount, 0), 0);
/** A cost without a name cannot be saved yet. Untouched empty rows are simply left out. */
export const costProblem = (c: Content) =>
  c.sections.some((s) => s.rows?.some((r) => r.amount > 0 && !r.label.trim()))
    ? "Write what each cost is for."
    : undefined;
export const readyToSave = (c: Content): Content => ({
  sections: c.sections.map((s) =>
    s.kind === "cost"
      ? { key: s.key, title: s.title, kind: s.kind, rows: (s.rows ?? []).filter((r) => r.label.trim()) }
      : s,
  ),
});

/** Fills in a quotation, part by part. The parts themselves come from the admin's template. */
export function QuotationEditor({
  content,
  summary,
  onChange,
  disabled = false,
}: {
  content: Content;
  summary: Dto<"SummaryLineDto">[];
  onChange: (c: Content) => void;
  disabled?: boolean;
}) {
  const change = (key: string, patch: Partial<Content["sections"][number]>) =>
    onChange({ sections: content.sections.map((s) => (s.key === key ? { ...s, ...patch } : s)) });
  return (
    <div className="grid gap-5">
      {content.sections.map((s) => (
        <section key={s.key} className="grid gap-2">
          <h3 className="font-semibold">
            {s.title}
            {s.kind === "auto" && <span className="font-normal text-muted"> (filled in for you)</span>}
          </h3>
          {s.kind === "auto" ? (
            <dl className="grid gap-x-6 gap-y-1 rounded-control bg-page p-3 text-small sm:grid-cols-2">
              {summary.map((l) => (
                <div key={l.label} className="flex gap-2">
                  <dt className="text-muted">{l.label}:</dt>
                  <dd>{l.value}</dd>
                </div>
              ))}
            </dl>
          ) : s.kind === "rich_text" ? (
            <RichTextEditor
              label={s.title}
              value={s.doc ?? { type: "doc" }}
              disabled={disabled}
              onChange={(doc) => change(s.key, { doc })}
            />
          ) : (
            <CostTable
              rows={s.rows ?? []}
              disabled={disabled}
              onChange={(rows) => change(s.key, { rows })}
              problem={costProblem(content)}
            />
          )}
        </section>
      ))}
    </div>
  );
}

function CostTable({
  rows,
  onChange,
  disabled,
  problem,
}: {
  rows: Row[];
  onChange: (rows: Row[]) => void;
  disabled: boolean;
  problem?: string;
}) {
  const shown = rows.length || disabled ? rows : [{ label: "", amount: 0 }];
  const set = (i: number, patch: Partial<Row>) => onChange(shown.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  return (
    <div className="rounded-control border border-line">
      <div
        aria-hidden
        className="grid grid-cols-[minmax(0,1fr)_8rem_2.75rem] gap-2 border-b border-line bg-page px-3 py-1.5 text-small text-muted"
      >
        <span>What it is for</span>
        <span className="text-right">Amount in ₹</span>
      </div>
      <ul className="divide-y divide-line">
        {shown.map((r, i) => (
          <li key={i} className="grid grid-cols-[minmax(0,1fr)_8rem_2.75rem] items-center gap-2 p-2">
            <input
              aria-label={`Cost ${i + 1}, what it is for`}
              value={r.label}
              maxLength={160}
              disabled={disabled}
              onChange={(e) => set(i, { label: e.target.value })}
              className={inputStyle}
            />
            <RupeeInput
              aria-label={`Cost ${i + 1}, amount in rupees`}
              value={r.amount}
              disabled={disabled}
              onChange={(amount) => set(i, { amount })}
            />
            {!disabled && (
              <button
                type="button"
                aria-label={`Remove cost ${i + 1}`}
                onClick={() => onChange(shown.filter((_, n) => n !== i))}
                className="grid size-11 place-items-center rounded-control text-muted hover:bg-page"
              >
                <X className="size-5" strokeWidth={1.75} aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-3">
        {disabled ? (
          <span />
        ) : (
          <Button kind="quiet" onClick={() => onChange([...shown, { label: "", amount: 0 }])}>
            <Plus strokeWidth={1.75} aria-hidden />
            Add a row
          </Button>
        )}
        <p className="font-semibold">
          Total <output className="tabular ml-3 text-lead">{rupees(rows.reduce((n, r) => n + r.amount, 0))}</output>
        </p>
      </div>
      {problem && (
        <div className="px-3 pb-3">
          <FieldError>{problem}</FieldError>
        </div>
      )}
    </div>
  );
}

/** Typed in rupees, kept in paise. */
export function RupeeInput({
  value,
  onChange,
  className,
  ...rest
}: {
  value: number;
  onChange: (paise: number) => void;
  className?: string;
  id?: string;
  disabled?: boolean;
  "aria-label"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}) {
  const id = useId();
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? (value ? new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(value / 100) : "");
  return (
    <input
      id={id}
      {...rest}
      inputMode="decimal"
      value={shown}
      placeholder="0"
      onChange={(e) => {
        const clean = e.target.value.replace(/[^\d.]/g, "").slice(0, 11);
        setText(clean);
        onChange(Math.round((Number(clean) || 0) * 100));
      }}
      onBlur={() => setText(null)}
      className={cn(inputStyle, "tabular text-right", className)}
    />
  );
}
