import { z } from 'zod';
import { docText, richDocSchema } from './rich-text.js';

const base = { key: z.string().regex(/^[a-z_]{2,30}$/), title: z.string().trim().min(1).max(80) };

export const sectionSchema = z.discriminatedUnion('kind', [
  z.strictObject({ ...base, kind: z.literal('auto') }),
  z.strictObject({ ...base, kind: z.literal('rich_text'), doc: richDocSchema }),
  z.strictObject({
    ...base,
    kind: z.literal('cost'),
    rows: z
      .array(z.strictObject({ label: z.string().trim().min(1).max(160), amount: z.int().min(0).max(1_000_000_000) }))
      .max(50),
  }),
]);

export const contentSchema = z
  .strictObject({ sections: z.array(sectionSchema).min(1).max(20) })
  .refine(
    (c) => new Set(c.sections.map((s) => s.key)).size === c.sections.length,
    'has two sections with the same key',
  );

export const templateSectionsSchema = z
  .array(z.strictObject({ ...base, kind: z.enum(['auto', 'rich_text', 'cost']) }))
  .min(1)
  .max(20)
  .refine((s) => new Set(s.map((x) => x.key)).size === s.length, 'has two sections with the same key')
  .refine((s) => s.filter((x) => x.kind === 'cost').length === 1, 'needs exactly one cost section');

export type QuotationContent = z.infer<typeof contentSchema>;
export type QuotationSection = z.infer<typeof sectionSchema>;
export type TemplateSection = z.infer<typeof templateSectionsSchema>[number];

/** The total is always the sum of the cost rows. The client never sends it. */
export const contentTotal = (content: QuotationContent): number =>
  content.sections.reduce((sum, s) => sum + (s.kind === 'cost' ? s.rows.reduce((n, r) => n + r.amount, 0) : 0), 0);

export const contentText = (content: QuotationContent): string =>
  content.sections
    .map(
      (s) =>
        `${s.title}\n${s.kind === 'rich_text' ? docText(s.doc) : s.kind === 'cost' ? s.rows.map((r) => r.label).join('\n') : ''}`,
    )
    .join('\n');

const outline = (c: QuotationContent) => c.sections.map((s) => `${s.key}|${s.kind}|${s.title}`).join('\n');
/** A vendor fills the template in; its sections are the admin's to change. */
export const sameOutline = (a: QuotationContent, b: QuotationContent) => outline(a) === outline(b);
