"use client";

import { TableKit } from "@tiptap/extension-table";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import type { RichDoc } from "@/lib/api/types";
import { cn } from "@/lib/cn";

/** Only the formatting the backend accepts. Pasted links, images and styles are dropped on arrival. */
const extensions = [
  StarterKit.configure({
    link: false,
    underline: false,
    strike: false,
    code: false,
    codeBlock: false,
    blockquote: false,
    horizontalRule: false,
    heading: { levels: [3] },
  }),
  TableKit.configure({ table: { resizable: false } }),
];

const TOOLS: { label: string; on: (e: Editor) => boolean; run: (e: Editor) => void }[] = [
  { label: "Bold", on: (e) => e.isActive("bold"), run: (e) => e.chain().focus().toggleBold().run() },
  { label: "Italic", on: (e) => e.isActive("italic"), run: (e) => e.chain().focus().toggleItalic().run() },
  {
    label: "Heading",
    on: (e) => e.isActive("heading"),
    run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  { label: "Bullets", on: (e) => e.isActive("bulletList"), run: (e) => e.chain().focus().toggleBulletList().run() },
  { label: "Numbers", on: (e) => e.isActive("orderedList"), run: (e) => e.chain().focus().toggleOrderedList().run() },
  {
    label: "Table",
    on: (e) => e.isActive("table"),
    run: (e) =>
      e.isActive("table")
        ? e.chain().focus().deleteTable().run()
        : e.chain().focus().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run(),
  },
];
const IN_TABLE: [string, (e: Editor) => void][] = [
  ["Add row", (e) => e.chain().focus().addRowAfter().run()],
  ["Remove row", (e) => e.chain().focus().deleteRow().run()],
  ["Add column", (e) => e.chain().focus().addColumnAfter().run()],
  ["Remove column", (e) => e.chain().focus().deleteColumn().run()],
];
const tool = "min-h-9 rounded-control px-2.5 text-small font-semibold pointer-coarse:min-h-11 pointer-coarse:px-3";

export function RichTextEditor({
  label,
  value,
  onChange,
  disabled = false,
  className,
}: {
  label: string;
  value: RichDoc;
  onChange: (doc: RichDoc) => void;
  disabled?: boolean;
  className?: string;
}) {
  const editor = useEditor({
    extensions,
    content: value.content?.length ? value : { type: "doc", content: [{ type: "paragraph" }] },
    editable: !disabled,
    immediatelyRender: false,
    // Its built-in styles are added as an inline tag, which the page's security policy refuses. They are in globals.css.
    injectCSS: false,
    editorProps: {
      attributes: {
        class: "doc min-h-28 px-3 py-2.5 outline-none",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": label,
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.getJSON() as unknown as RichDoc),
  });
  const active = useEditorState({ editor, selector: ({ editor: e }) => (e ? TOOLS.map((t) => t.on(e)) : null) });
  return (
    <div
      className={cn("focus-within-ring overflow-hidden rounded-control border border-muted/60 bg-surface", className)}
    >
      {!disabled && (
        <div
          role="toolbar"
          aria-label={`Formatting: ${label}`}
          className="flex flex-wrap gap-0.5 border-b border-line bg-page p-1"
        >
          {TOOLS.map((t, i) => (
            <button
              key={t.label}
              type="button"
              aria-pressed={active?.[i] ?? false}
              disabled={!editor}
              onClick={() => editor && t.run(editor)}
              className={cn(tool, active?.[i] ? "bg-brand text-surface" : "text-brand hover:bg-brand-tint")}
            >
              {t.label}
            </button>
          ))}
          {active?.at(-1) &&
            IN_TABLE.map(([name, run]) => (
              <button
                key={name}
                type="button"
                onClick={() => editor && run(editor)}
                className={cn(tool, "text-muted hover:bg-brand-tint")}
              >
                {name}
              </button>
            ))}
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
