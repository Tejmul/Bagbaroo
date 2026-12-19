import type { QuotationContent, TemplateSection } from '../../common/rich-text/content.js';
import { emptyDoc, type RichDoc } from '../../common/rich-text/rich-text.js';

interface Plan {
  itinerary: RichDoc;
  inclusions: RichDoc;
  exclusions: RichDoc;
}

/** Template sections filled from the package by their key (ARCHITECTURE.md section 9). A basic plan also gets its price. */
export function prefill(
  sections: TemplateSection[],
  plan: Plan | null,
  price: { label: string; amount: number } | null,
): QuotationContent {
  const docs: Record<string, RichDoc> = plan
    ? { plan: plan.itinerary, included: plan.inclusions, excluded: plan.exclusions }
    : {};
  return {
    sections: sections.map(({ key, title, kind }) =>
      kind === 'auto'
        ? { key, title, kind }
        : kind === 'cost'
          ? { key, title, kind, rows: price ? [price] : [] }
          : { key, title, kind, doc: docs[key] ?? emptyDoc() },
    ),
  };
}
