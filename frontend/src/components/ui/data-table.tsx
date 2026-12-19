"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface Column<T> {
  head: string;
  cell: (row: T) => ReactNode;
  /** The column that names the row; it becomes the card's title on a phone. */
  main?: boolean;
  right?: boolean;
}

/**
 * Rows where there is room for them, cards where there is not: a phone, an upright tablet, or a laptop page with
 * a sidebar beside it. It goes by the width the table has, not by the device. Every row ends with a button naming the next action.
 */
export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  action,
}: {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  action?: (row: T) => ReactNode;
}) {
  return (
    <div className="@container">
      <div className="divide-y divide-line rounded-card border border-line bg-surface @4xl:divide-y-0 @4xl:overflow-x-auto">
        <table className="hidden w-full border-collapse text-small @4xl:table">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-line text-left text-muted">
              {columns.map((c) => (
                <th
                  key={c.head}
                  scope="col"
                  className={cn("whitespace-nowrap px-4 py-2.5 font-semibold", c.right && "text-right")}
                >
                  {c.head}
                </th>
              ))}
              {action && (
                <th scope="col" className="px-4 py-2.5">
                  <span className="sr-only">Next action</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={rowKey(row)} className="h-11 hover:bg-page">
                {columns.map((c) => (
                  <td
                    key={c.head}
                    className={cn("px-4 py-2", c.main && "font-semibold", c.right && "tabular text-right")}
                  >
                    {c.cell(row)}
                  </td>
                ))}
                {action && <td className="px-4 py-2 text-right">{action(row)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.map((row) => (
          <div key={rowKey(row)} className="grid gap-2 p-4 @4xl:hidden">
            <dl className="grid gap-1">
              {columns.map((c) => {
                const shown = c.cell(row);
                // A card does not need a line that says nothing.
                if (shown === "" || shown === null) return null;
                return (
                  <div key={c.head} className={cn("flex justify-between gap-4", c.main && "font-semibold")}>
                    <dt className={cn("shrink-0 text-small text-muted", c.main && "sr-only")}>{c.head}</dt>
                    <dd className={cn("min-w-0 break-words", c.main ? "text-lead" : "text-right")}>{shown}</dd>
                  </div>
                );
              })}
            </dl>
            {action && <div className="[&>*]:w-full @2xl:[&>*]:w-auto">{action(row)}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
