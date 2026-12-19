import { createElement, Fragment, type ReactNode } from "react";
import type { RichDoc, RichNode } from "@/lib/api/types";
import { cn } from "@/lib/cn";

const TAG: Record<string, string> = {
  paragraph: "p",
  bulletList: "ul",
  orderedList: "ol",
  listItem: "li",
  tableRow: "tr",
  tableCell: "td",
  tableHeader: "th",
};

/** Draws a stored document as elements, node by node. Text is always text; there is no HTML anywhere (SECURITY.md 6). */
export function draw(node: RichNode, key: number): ReactNode {
  if (node.type === "text")
    return (node.marks ?? []).reduce<ReactNode>(
      (inner, m) =>
        m.type === "bold" ? (
          <strong key={key}>{inner}</strong>
        ) : m.type === "italic" ? (
          <em key={key}>{inner}</em>
        ) : (
          inner
        ),
      <Fragment key={key}>{node.text}</Fragment>,
    );
  if (node.type === "hardBreak") return <br key={key} />;
  const children = node.content?.map(draw);
  if (node.type === "table")
    return (
      <div key={key} className="overflow-x-auto">
        <table>
          <tbody>{children}</tbody>
        </table>
      </div>
    );
  if (node.type === "heading") return createElement(node.attrs?.level === 2 ? "h2" : "h3", { key }, children);
  const tag = TAG[node.type];
  return tag ? createElement(tag, { key }, children) : null;
}

export function RichText({ doc, className }: { doc: RichDoc; className?: string }) {
  return (
    <div className={cn("doc break-words", className)}>{((doc.content ?? []) as unknown as RichNode[]).map(draw)}</div>
  );
}

const text = (n: RichNode): string => n.text ?? (n.content ?? []).map(text).join("");
export const isEmptyDoc = (doc: RichDoc) => !((doc.content ?? []) as unknown as RichNode[]).some((n) => text(n).trim());
