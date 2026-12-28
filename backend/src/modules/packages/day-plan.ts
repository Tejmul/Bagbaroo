import type { RichDoc, RichNode } from '../../common/rich-text/rich-text.js';

const FREE_DAY = 'Free day. Rest, or tell us what you would like to see.';
const DAY = /^(\s*day\s+)(\d+)/i;

const firstText = (n: RichNode): string => n.text ?? (n.content?.[0] ? firstText(n.content[0]) : '');
const numbered = (n: RichNode, day: number): RichNode =>
  n.text !== undefined
    ? { ...n, text: n.text.replace(DAY, `$1${day}`) }
    : { ...n, content: n.content!.map((c, i) => (i === 0 ? numbered(c, day) : c)) };

/**
 * A package's plan has a fixed number of days, but the traveller chooses the nights. N nights are N + 1 days, so the
 * plan is stretched with free days, or its later days are left out; the last day, the departure, stays last.
 * Only a plan written as "Day 1: …, Day 2: …" is touched. The trip partner and the admin still edit the result.
 */
export function fitDays(plan: RichDoc, nights: number): RichDoc {
  const days = (plan.content ?? []).filter((n) => n.content?.length);
  const inOrder = days.every((n, i) => n.type === 'paragraph' && DAY.exec(firstText(n))?.[2] === String(i + 1));
  const wanted = nights + 1;
  if (!days.length || !inOrder || days.length === wanted) return plan;
  const last = days.length > 1 ? days.slice(-1) : [];
  const before = days.slice(0, days.length - last.length).slice(0, wanted - last.length);
  const free = Array.from({ length: wanted - last.length - before.length }, (_, i): RichNode => ({
    type: 'paragraph',
    content: [{ type: 'text', text: `Day ${before.length + i + 1}: ${FREE_DAY}` }],
  }));
  return { ...plan, content: [...before, ...free, ...last.map((n) => numbered(n, wanted))] };
}
