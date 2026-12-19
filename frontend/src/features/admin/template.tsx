"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/layout/shell";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { inputStyle } from "@/components/ui/field";
import { Loaded } from "@/components/ui/states";
import { ImagePicker, type Picture } from "@/features/files/image-picker";
import { openLink } from "@/features/files/upload";
import { QuotationDocument } from "@/features/quotation/quotation-document";
import { RichTextEditor } from "@/features/quotation/rich-text-editor";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Dto, RichDoc } from "@/lib/api/types";
import { useTemplate } from "./data";

type Template = Dto<"QuotationTemplateDto">;
const KIND = { auto: "Filled in from the request", rich_text: "Text", cost: "Costs and total" } as const;
const SAMPLE_TEXT: RichDoc = {
  type: "doc",
  content: [
    { type: "paragraph", content: [{ type: "text", text: "Here comes what you or the vendor writes." }] },
  ] as never,
};

/** A20 */
export const TemplatePage = () => <Loaded query={useTemplate()}>{(t) => <TemplateEditor t={t} />}</Loaded>;

function TemplateEditor({ t }: { t: Template }) {
  const [form, setForm] = useState({
    header: t.header,
    footer: t.footer,
    sections: t.sections,
    defaultTerms: t.defaultTerms,
  });
  const [logo, setLogo] = useState<Picture[]>(t.logoFileId ? [{ fileId: t.logoFileId, url: null }] : []);
  const [dirty, setDirty] = useState(false);
  const set = (patch: Partial<typeof form>) => {
    setForm({ ...form, ...patch });
    setDirty(true);
  };
  const save = useAction(
    () => take(api.PUT("/api/v1/admin/quotation-template", { body: { ...form, logoFileId: logo[0]?.fileId ?? null } })),
    { refresh: [["template"]], done: "Template saved", onDone: () => setDirty(false) },
  );
  const preview = useAction(() => openLink(take(api.POST("/api/v1/admin/quotation-template/preview-pdf"))));
  const sections = form.sections;
  const move = (i: number, by: number) => {
    const next = [...sections];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    set({ sections: next });
  };
  const addSection = () => {
    let n = sections.length;
    const key = () => `extra_${String.fromCharCode(97 + (n % 26))}`;
    while (sections.some((s) => s.key === key())) n++;
    set({ sections: [...sections, { key: key(), title: "New section", kind: "rich_text" }] });
  };
  return (
    <>
      <PageHeader
        title="Quotation template"
        note="Every new quotation starts from this. Quotations that already exist do not change."
      >
        <Button busy={preview.isPending} disabled={dirty} onClick={() => preview.mutate()}>
          Preview PDF
        </Button>
        <Button
          kind="primary"
          disabled={!dirty || sections.some((s) => !s.title.trim())}
          busy={save.isPending}
          onClick={() => save.mutate()}
        >
          Save template
        </Button>
      </PageHeader>
      <div className="grid gap-5 xl:grid-cols-2 xl:items-start">
        <div className="grid gap-5">
          <Card className="grid gap-5">
            <ImagePicker
              label="Logo"
              purpose="template_logo"
              value={logo}
              onChange={(v) => {
                setLogo(v);
                setDirty(true);
              }}
            />
            <Part title="Header" hint="Your name, address and contact details">
              <RichTextEditor label="Header" value={form.header} onChange={(header) => set({ header })} />
            </Part>
          </Card>
          <Card>
            <CardTitle
              aside={
                <Button onClick={addSection} disabled={sections.length >= 20}>
                  Add section
                </Button>
              }
            >
              Sections
            </CardTitle>
            <ol className="divide-y divide-line">
              {sections.map((s, i) => (
                <li key={s.key} className="flex flex-wrap items-center gap-2 py-3">
                  <div className="min-w-48 flex-1">
                    <input
                      aria-label={`Title of section ${i + 1}`}
                      value={s.title}
                      maxLength={80}
                      onChange={(e) =>
                        set({ sections: sections.map((x) => (x === s ? { ...s, title: e.target.value } : x)) })
                      }
                      className={inputStyle}
                    />
                    <p className="mt-1 text-small text-muted">{KIND[s.kind]}</p>
                  </div>
                  <Button kind="quiet" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${s.title} up`}>
                    <ArrowUp strokeWidth={1.75} aria-hidden />
                    Up
                  </Button>
                  <Button
                    kind="quiet"
                    disabled={i === sections.length - 1}
                    onClick={() => move(i, 1)}
                    aria-label={`Move ${s.title} down`}
                  >
                    <ArrowDown strokeWidth={1.75} aria-hidden />
                    Down
                  </Button>
                  {s.kind === "rich_text" && (
                    <Button
                      kind="quiet"
                      onClick={() => set({ sections: sections.filter((x) => x !== s) })}
                      aria-label={`Remove ${s.title}`}
                    >
                      Remove
                    </Button>
                  )}
                </li>
              ))}
            </ol>
          </Card>
          <Card className="grid gap-5">
            <Part title="Standard terms and conditions" hint="You can still change them in each quotation">
              <RichTextEditor
                label="Standard terms and conditions"
                value={form.defaultTerms}
                onChange={(defaultTerms) => set({ defaultTerms })}
              />
            </Part>
            <Part title="Footer">
              <RichTextEditor label="Footer" value={form.footer} onChange={(footer) => set({ footer })} />
            </Part>
          </Card>
        </div>
        <section className="grid gap-2 xl:sticky xl:top-4 xl:max-h-[calc(100dvh-2rem)] xl:overflow-y-auto">
          <h2 className="font-semibold">How it looks</h2>
          <QuotationDocument
            header={form.header}
            footer={form.footer}
            terms={form.defaultTerms}
            total={{ amount: 8500000, currency: "INR" }}
            summary={[
              { label: "Destination", value: "Sample destination" },
              { label: "Nights", value: "5" },
            ]}
            content={{
              sections: sections.map((s) => ({
                ...s,
                ...(s.kind === "rich_text" && { doc: SAMPLE_TEXT }),
                ...(s.kind === "cost" && { rows: [{ label: "Trip cost, 5 nights", amount: 8500000 }] }),
              })),
            }}
          />
          <p className="text-small text-muted">The logo is shown in the PDF.</p>
        </section>
      </div>
    </>
  );
}

const Part = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <section className="grid gap-2">
    <h2 className="font-semibold">{title}</h2>
    {hint && <p className="text-small text-muted">{hint}</p>}
    {children}
  </section>
);
