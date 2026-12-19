import type { Dto } from "@/lib/api/types";
import { dateTime } from "@/lib/format";

const ROLE: Record<string, string> = { user: "traveller", vendor: "trip partner", admin: "admin", system: "automatic" };
/** "final_quotation.sent" reads as "Final quotation sent". */
export const actionWords = (action: string) => {
  const words = action.replace(/[._]/g, " ");
  return words[0].toUpperCase() + words.slice(1);
};
const value = (v: unknown): string =>
  v === null || v === undefined
    ? "none"
    : typeof v === "object"
      ? Array.isArray(v)
        ? v.map(value).join(", ") || "none"
        : Object.entries(v)
            .map(([k, x]) => `${k}: ${value(x)}`)
            .join(", ")
      : String(v);
export const details = (o: object | null) =>
  Object.entries(o ?? {})
    .filter(([, v]) => v !== null && v !== undefined)
    .map(([k, v]) => `${k.replace(/([A-Z])/g, " $1").toLowerCase()}: ${value(v)}`)
    .join(" · ");

export function History({ items }: { items: Dto<"HistoryEntryDto">[] }) {
  if (!items.length) return <p className="text-muted">Nothing has happened yet.</p>;
  return (
    <ol className="grid gap-4 border-l-2 border-line pl-4">
      {items.map((h, i) => (
        <li key={i}>
          <p className="font-semibold">{actionWords(h.action)}</p>
          <p className="text-small text-muted">
            {dateTime(h.at)} · {h.actorName || "System"} ({ROLE[h.actorRole] ?? h.actorRole})
          </p>
          {h.detail && <p className="break-words text-small">{details(h.detail)}</p>}
        </li>
      ))}
    </ol>
  );
}
