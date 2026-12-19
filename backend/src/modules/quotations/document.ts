import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import type { QuotationContent } from '../../common/rich-text/content.js';
import { docHtml, docText, escapeHtml, type RichDoc } from '../../common/rich-text/rich-text.js';
import { formatMoney } from '../../common/time/time.js';
import type { SummaryLineDto } from './quotations.dto.js';

export interface QuotationDocument {
  title: string;
  logo: { body: Buffer; contentType: string } | null;
  header: RichDoc;
  footer: RichDoc;
  summary: SummaryLineDto[];
  content: QuotationContent;
  total: number;
  currency: string;
  terms: RichDoc;
  /** Already formatted, or null for a preview. */
  validUntil: string | null;
  watermark?: string;
}

const require = createRequire(import.meta.url);
const FACES: [family: string, pkg: string, weight: number][] = [
  ['Cormorant Garamond', 'cormorant-garamond', 500],
  ['Hanken Grotesk', 'hanken-grotesk', 400],
  ['Hanken Grotesk', 'hanken-grotesk', 700],
];
const RANGE = { latin: 'U+0000-00FF,U+2000-206F,U+2212', 'latin-ext': 'U+0100-02FF,U+1E00-1EFF,U+20A0-20CF' };
let fontCss: Promise<string> | undefined;

/** The PDF browser has no network, so the typefaces travel inside the page. */
function fonts(): Promise<string> {
  return (fontCss ??= Promise.all(
    FACES.flatMap(([family, pkg, weight]) =>
      (Object.keys(RANGE) as (keyof typeof RANGE)[]).map(async (subset) => {
        const file = await readFile(
          require.resolve(`@fontsource/${pkg}/files/${pkg}-${subset}-${weight}-normal.woff2`),
        );
        return `@font-face{font-family:"${family}";font-weight:${weight};src:url(data:font/woff2;base64,${file.toString('base64')}) format("woff2");unicode-range:${RANGE[subset]}}`;
      }),
    ),
  ).then((faces) => faces.join('')));
}

// Colours and type follow DESIGN.md. This is the only backend file that holds them.
const CSS = `
@page{size:A4;margin:16mm 16mm 18mm}
*{box-sizing:border-box}
body{margin:0;font:400 10.5pt/1.5 "Hanken Grotesk",sans-serif;color:#131C1E}
h1,h2,h3{font-family:"Cormorant Garamond",serif;font-weight:500;line-height:1.2;color:#15454A;margin:0}
h1{font-size:26pt} h2{font-size:17pt;margin:8mm 0 2.5mm} h3{font-family:"Hanken Grotesk",sans-serif;font-weight:700;font-size:11pt;margin:4mm 0 1mm;color:#131C1E}
p{margin:0 0 2mm} ul,ol{margin:0 0 2mm;padding-left:5mm} li p{margin:0}
header{display:flex;gap:8mm;align-items:flex-start;justify-content:space-between;border-bottom:.5mm solid #15454A;padding-bottom:5mm;margin-bottom:6mm}
header img{max-height:20mm;max-width:60mm} header .text{text-align:right;font-size:9.5pt}
.summary{width:100%;border-collapse:collapse} .summary th{text-align:left;font-weight:400;color:#5A6668;width:34mm}
.summary th,.summary td{padding:1.2mm 0;border-bottom:.2mm solid #DCE1E0;vertical-align:top}
.cost{width:100%;border-collapse:collapse} .cost td{padding:1.8mm 0;border-bottom:.2mm solid #DCE1E0;vertical-align:top}
.cost td:last-child{text-align:right;white-space:nowrap;padding-left:6mm;font-variant-numeric:tabular-nums}
.cost tr.total td{border-bottom:0;border-top:.5mm solid #15454A;font-weight:700;font-size:13pt}
.doc table{width:100%;border-collapse:collapse;margin:2mm 0} .doc th,.doc td{border:.2mm solid #DCE1E0;padding:1.5mm 2mm;text-align:left;vertical-align:top}
tr,h2,h3,li{break-inside:avoid} h2,h3{break-after:avoid}
.valid{margin:6mm 0 0;padding:3mm 4mm;background:#E6EEEE;border-radius:2mm}
.terms{font-size:9pt;color:#131C1E} footer{margin-top:8mm;padding-top:3mm;border-top:.2mm solid #DCE1E0;font-size:9pt;color:#5A6668}
.mark{display:inline-block;margin-top:2mm;padding:.5mm 3mm;border-radius:4mm;background:#E9EDED;color:#485254;font-size:9pt}
`;

const has = (doc: RichDoc) => docText(doc).trim().length > 0;
const rich = (doc: RichDoc, cls = 'doc') => `<div class="${cls}">${docHtml(doc)}</div>`;

/** The one place a quotation becomes a page. Every value is escaped, here or in `docHtml`. */
export async function quotationHtml(q: QuotationDocument): Promise<string> {
  const sections = q.content.sections.map((s) => {
    const title = `<h2>${escapeHtml(s.title)}</h2>`;
    if (s.kind === 'auto')
      return `${title}<table class="summary">${q.summary.map((l) => `<tr><th>${escapeHtml(l.label)}</th><td>${escapeHtml(l.value)}</td></tr>`).join('')}</table>`;
    if (s.kind === 'rich_text') return has(s.doc) ? title + rich(s.doc) : '';
    const rows = s.rows
      .map((r) => `<tr><td>${escapeHtml(r.label)}</td><td>${escapeHtml(formatMoney(r.amount, q.currency))}</td></tr>`)
      .join('');
    return `${title}<table class="cost">${rows}<tr class="total"><td>Total</td><td>${escapeHtml(formatMoney(q.total, q.currency))}</td></tr></table>`;
  });
  const logo = q.logo
    ? `<img alt="" src="data:${escapeHtml(q.logo.contentType)};base64,${q.logo.body.toString('base64')}">`
    : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(q.title)}</title><style>${await fonts()}${CSS}</style></head><body>
<header><div>${logo}<h1>${escapeHtml(q.title)}</h1>${q.watermark ? `<span class="mark">${escapeHtml(q.watermark)}</span>` : ''}</div>${has(q.header) ? rich(q.header, 'text') : ''}</header>
${sections.join('\n')}
${q.validUntil ? `<p class="valid">This quotation is valid until <strong>${escapeHtml(q.validUntil)}</strong>.</p>` : ''}
${has(q.terms) ? `<h2>Terms and conditions</h2>${rich(q.terms, 'doc terms')}` : ''}
${has(q.footer) ? `<footer>${docHtml(q.footer)}</footer>` : ''}
</body></html>`;
}
