import { PageHeader } from "@/components/layout/shell";
import { RichText } from "@/features/quotation/rich-text";
import { publicGet } from "@/lib/api/public";
import type { Dto } from "@/lib/api/types";
import { date } from "@/lib/format";

export async function PolicyPage({ kind, title }: { kind: Dto<"PolicyDto">["kind"]; title: string }) {
  const policy = (await publicGet<Dto<"PolicyDto">>(`policies/${kind}`))!;
  return (
    <>
      <PageHeader title={title} note={policy.updatedAt ? `Last changed ${date(policy.updatedAt)}` : undefined} />
      <RichText doc={policy.doc} className="max-w-[68ch]" />
    </>
  );
}
