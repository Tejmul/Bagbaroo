import { draw, RichText } from "@/features/quotation/rich-text";
import type { RichDoc, RichNode } from "@/lib/api/types";

/** "Day 1: ", "Day 2 to 4 - " at the start of a line. */
const DAY = /^\s*(day\s+\d+(?:\s*(?:to|[-–])\s*\d+)?)\s*(?:[:.,–-]\s*|$)/i;

interface Stop {
  label: string;
  parts: RichNode[];
}

/** One stop per day, each with everything written under it. Null when the text is not written day by day. */
function stopsOf(doc: RichDoc): Stop[] | null {
  const stops: Stop[] = [];
  for (const node of (doc.content ?? []) as unknown as RichNode[]) {
    const [first, ...rest] = node.content ?? [];
    const day = node.type === "paragraph" || node.type === "heading" ? DAY.exec(first?.text ?? "") : null;
    if (day)
      stops.push({
        label: day[1],
        parts: [
          { ...node, type: "paragraph", content: [{ ...first, text: first.text!.slice(day[0].length) }, ...rest] },
        ],
      });
    else if (stops.length) stops.at(-1)!.parts.push(node);
    else return null;
  }
  return stops.length > 1 ? stops : null;
}

/** A day-by-day plan as a route: the same line with stops that every trip is drawn with. */
export function DayPlan({ doc }: { doc: RichDoc }) {
  const stops = stopsOf(doc);
  if (!stops) return <RichText doc={doc} className="max-w-[68ch]" />;
  return (
    <ol>
      {stops.map((s, i) => (
        <li key={i} className="relative grid grid-cols-[1rem_minmax(0,1fr)] gap-x-4 pb-5 last:pb-0">
          {i < stops.length - 1 && (
            <span aria-hidden className="absolute bottom-[-0.5rem] left-[7px] top-4 w-0.5 bg-brand" />
          )}
          <span aria-hidden className="relative mt-1 size-4 rounded-pill border-3 border-brand bg-surface" />
          <div className="grid gap-x-4 sm:grid-cols-[5.5rem_minmax(0,1fr)]">
            <h3 className="tabular font-semibold">{s.label}</h3>
            <div className="doc max-w-[60ch] break-words">{s.parts.map(draw)}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}
