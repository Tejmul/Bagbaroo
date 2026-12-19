import { z } from 'zod';

/**
 * Rich text is stored as the editor's JSON, checked against this fixed list of node types.
 * No links, no images, no styles, no HTML (SECURITY.md 6).
 */
export type RichNode = {
  type: string;
  attrs?: { level: number };
  content?: RichNode[];
  marks?: { type: string }[];
  text?: string;
};
export type RichDoc = RichNode & { type: 'doc' };

const CHILDREN: Record<string, string[]> = {
  doc: ['paragraph', 'heading', 'bulletList', 'orderedList', 'table'],
  paragraph: ['text', 'hardBreak'],
  heading: ['text', 'hardBreak'],
  bulletList: ['listItem'],
  orderedList: ['listItem'],
  listItem: ['paragraph', 'bulletList', 'orderedList'],
  table: ['tableRow'],
  tableRow: ['tableCell', 'tableHeader'],
  tableCell: ['paragraph', 'bulletList', 'orderedList'],
  tableHeader: ['paragraph'],
  hardBreak: [],
};
const MAX_NODES = 3000;
const MAX_TEXT = 50_000;
const MAX_DEPTH = 12;

/** Rebuilds the document from known parts only. Returns null if anything is out of place. */
export function cleanDoc(input: unknown): RichDoc | null {
  let nodes = 0;
  let chars = 0;
  const isObject = (v: unknown): v is Record<string, unknown> =>
    typeof v === 'object' && v !== null && !Array.isArray(v);

  const visit = (raw: unknown, allowed: string[], depth: number): RichNode | null => {
    if (!isObject(raw) || typeof raw.type !== 'string' || !allowed.includes(raw.type)) return null;
    if (++nodes > MAX_NODES || depth > MAX_DEPTH) return null;
    if (raw.type === 'text') {
      if (typeof raw.text !== 'string' || !raw.text || (chars += raw.text.length) > MAX_TEXT) return null;
      const marks = raw.marks ?? [];
      if (!Array.isArray(marks) || !marks.every((m) => isObject(m) && (m.type === 'bold' || m.type === 'italic')))
        return null;
      return {
        type: 'text',
        text: raw.text,
        ...(marks.length && { marks: marks.map((m: { type: string }) => ({ type: m.type })) }),
      };
    }
    const children = raw.content ?? [];
    if (!Array.isArray(children)) return null;
    const content: RichNode[] = [];
    for (const child of children) {
      const clean = visit(child, CHILDREN[raw.type]!, depth + 1);
      if (!clean) return null;
      content.push(clean);
    }
    const node: RichNode = { type: raw.type, ...(content.length && { content }) };
    if (raw.type === 'heading') node.attrs = { level: isObject(raw.attrs) && raw.attrs.level === 2 ? 2 : 3 };
    return node;
  };
  return visit(input, ['doc'], 0) as RichDoc | null;
}

export const richDocSchema = z.unknown().transform((value, ctx): RichDoc => {
  const doc = cleanDoc(value);
  if (!doc) {
    ctx.addIssue({ code: 'custom', message: 'contains formatting that is not allowed' });
    return z.NEVER;
  }
  return doc;
});

export const emptyDoc = (): RichDoc => ({ type: 'doc', content: [{ type: 'paragraph' }] });
export const docFromLines = (...lines: string[]): RichDoc => ({
  type: 'doc',
  content: lines.map((text) => ({ type: 'paragraph', ...(text && { content: [{ type: 'text', text }] }) })),
});
export const docFromList = (...items: string[]): RichDoc => ({
  type: 'doc',
  content: [
    {
      type: 'bulletList',
      content: items.map((text) => ({
        type: 'listItem',
        content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
      })),
    },
  ],
});

export function docText(node: RichNode): string {
  if (node.type === 'text') return node.text ?? '';
  const inner = (node.content ?? []).map(docText).join('');
  return ['paragraph', 'heading', 'listItem', 'hardBreak', 'tableCell', 'tableHeader'].includes(node.type)
    ? `${inner}\n`
    : inner;
}

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const TAG: Record<string, string> = {
  paragraph: 'p',
  bulletList: 'ul',
  orderedList: 'ol',
  listItem: 'li',
  table: 'table',
  tableRow: 'tr',
  tableCell: 'td',
  tableHeader: 'th',
};

/** The only place rich text becomes HTML. Every text node is escaped. */
export function docHtml(node: RichNode): string {
  if (node.type === 'text') {
    let out = escapeHtml(node.text ?? '');
    for (const mark of node.marks ?? []) out = mark.type === 'bold' ? `<strong>${out}</strong>` : `<em>${out}</em>`;
    return out;
  }
  if (node.type === 'hardBreak') return '<br>';
  const inner = (node.content ?? []).map(docHtml).join('');
  if (node.type === 'doc') return inner;
  const tag = node.type === 'heading' ? (node.attrs?.level === 2 ? 'h2' : 'h3') : TAG[node.type]!;
  return `<${tag}>${inner}</${tag}>`;
}
