import type { ReactNode } from "react";
import type { Dto, Money, RichDoc } from "@/lib/api/types";
import { money } from "@/lib/format";
import { isEmptyDoc, RichText } from "./rich-text";

export type Content = Dto<"QuotationContentDto">;
export type Section = Content["sections"][number];

const Part = ({ title, first = false, children }: { title: string; first?: boolean; children: ReactNode }) => (
  <section className={first ? undefined : "border-t border-line pt-5"}>
    <h2 className="mb-2 text-lead font-semibold text-brand">{title}</h2>
    {children}
  </section>
);

/** The quotation on screen. The backend's PDF shows the same parts in the same order. */
export function QuotationDocument({
  header,
  footer,
  summary,
  content,
  total,
  terms,
}: {
  header?: RichDoc;
  footer?: RichDoc;
  summary: Dto<"SummaryLineDto">[];
  content: Content;
  total: Money;
  terms?: RichDoc;
}) {
  return (
    <article className="grid gap-5 rounded-card border border-line bg-surface p-4 md:p-8">
      {header && !isEmptyDoc(header) && <RichText doc={header} className="border-b-2 border-brand pb-4" />}
      {content.sections.map((s, i) => (
        <Part key={s.key} title={s.title} first={i === 0}>
          {s.kind === "auto" ? (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 md:gap-x-6">
              {summary.map((l) => (
                <div key={l.label}>
                  <dt className="text-small text-muted">{l.label}</dt>
                  <dd>{l.value}</dd>
                </div>
              ))}
            </dl>
          ) : s.kind === "rich_text" ? (
            s.doc && !isEmptyDoc(s.doc) ? (
              <RichText doc={s.doc} />
            ) : (
              <p className="text-muted">Nothing written yet.</p>
            )
          ) : (
            <table className="w-full">
              <caption className="sr-only">{s.title}</caption>
              <tbody className="divide-y divide-line">
                {s.rows?.map((r, i) => (
                  <tr key={i}>
                    <th scope="row" className="py-2 pr-4 text-left font-normal">
                      {r.label}
                    </th>
                    <td className="tabular whitespace-nowrap py-2 text-right">
                      {money({ amount: r.amount, currency: total.currency })}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-ink">
                  <th scope="row" className="py-3 text-left font-semibold">
                    Total
                  </th>
                  <td className="price whitespace-nowrap py-3 text-right text-h3">{money(total)}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </Part>
      ))}
      {terms && !isEmptyDoc(terms) && (
        <Part title="Terms and conditions">
          <RichText doc={terms} className="text-small" />
        </Part>
      )}
      {footer && !isEmptyDoc(footer) && (
        <RichText doc={footer} className="border-t border-line pt-4 text-small text-muted" />
      )}
    </article>
  );
}
