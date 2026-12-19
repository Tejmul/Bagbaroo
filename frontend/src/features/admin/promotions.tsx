"use client";

import { useState } from "react";
import { PageHeader } from "@/components/layout/shell";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Checkbox, SelectField, TextArea, TextField } from "@/components/ui/field";
import { EmptyState, Loaded } from "@/components/ui/states";
import { Photo } from "@/components/ui/photo";
import { ImagePicker, type Picture } from "@/features/files/image-picker";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Dto } from "@/lib/api/types";
import { date, INDIA, instant, isoDay } from "@/lib/format";
import { useNow } from "@/lib/use-now";
import { usePackages, usePromotions } from "./data";

type Promotion = Dto<"AdminPromotionDto">;
const refresh = [["admin-promotions"]];
const state = (p: Promotion, now: number) =>
  !p.active
    ? "Switched off"
    : Date.parse(p.endsAt) <= now
      ? "Over"
      : Date.parse(p.startsAt) > now
        ? "Starts later"
        : "On the home page now";

/** A14 */
export function AdminPromotions() {
  const now = useNow();
  const [editing, setEditing] = useState<Promotion | "new" | null>(null);
  const [removing, setRemoving] = useState<Promotion | null>(null);
  const toggle = useAction(
    (p: Promotion) =>
      take(api.PATCH("/api/v1/admin/promotions/{id}", { params: { path: { id: p.id } }, body: { active: !p.active } })),
    { refresh, done: (p) => (p.active ? "Switched on" : "Switched off") },
  );
  const remove = useAction(
    (id: string) => take(api.DELETE("/api/v1/admin/promotions/{id}", { params: { path: { id } } })),
    { refresh, done: "Promotion deleted", onDone: () => setRemoving(null) },
  );
  return (
    <>
      <PageHeader title="Promotions" note="The large pictures at the top of the home page.">
        <Button kind="primary" onClick={() => setEditing("new")}>
          New promotion
        </Button>
      </PageHeader>
      <Loaded query={usePromotions()}>
        {({ items }) =>
          items.length ? (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {items.map((p) => (
                <li
                  key={p.id}
                  className="grid content-between overflow-hidden rounded-card border border-line bg-surface"
                >
                  <div>
                    <Photo src={p.imageUrl} alt="" width={600} height={300} className="aspect-2/1 w-full" />
                    <div className="grid gap-1 p-4">
                      <h2 className="text-lead font-semibold">{p.title}</h2>
                      <p className="text-small">{p.body}</p>
                      <p className="text-small text-muted">
                        {date(p.startsAt)} to {date(p.endsAt)}
                        {p.packageTitle && ` · ${p.packageTitle}`}
                      </p>
                      <p className="text-small font-semibold">{state(p, now)}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 border-t border-line p-3">
                    <Button
                      onClick={() => toggle.mutate(p)}
                      busy={toggle.isPending && toggle.variables.id === p.id}
                      aria-label={`Switch ${p.active ? "off" : "on"}: ${p.title}`}
                    >
                      Switch {p.active ? "off" : "on"}
                    </Button>
                    <Button kind="quiet" onClick={() => setEditing(p)} aria-label={`Edit: ${p.title}`}>
                      Edit
                    </Button>
                    <Button kind="quiet" onClick={() => setRemoving(p)} aria-label={`Delete: ${p.title}`}>
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState>No promotions. Without one the home page starts with “Where would you like to go?”</EmptyState>
          )
        }
      </Loaded>
      {editing && (
        <Dialog open onClose={() => setEditing(null)} title={editing === "new" ? "New promotion" : "Edit promotion"}>
          <PromotionForm p={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
        </Dialog>
      )}
      <ConfirmDialog
        open={!!removing}
        danger
        onClose={() => setRemoving(null)}
        title="Delete this promotion?"
        action="Delete"
        busy={remove.isPending}
        onConfirm={() => remove.mutate(removing!.id)}
      >
        <p>“{removing?.title}” is removed for good. To hide it for a while, switch it off instead.</p>
      </ConfirmDialog>
    </>
  );
}

function PromotionForm({ p, onDone }: { p: Promotion | null; onDone: () => void }) {
  const packages = usePackages().data?.items.filter((x) => x.status === "published") ?? [];
  const [today] = useState(() => isoDay(new Date(), INDIA));
  const [form, setForm] = useState({
    title: p?.title ?? "",
    body: p?.body ?? "",
    packageId: p?.packageId ?? "",
    from: p ? isoDay(p.startsAt, INDIA) : today,
    to: p ? isoDay(p.endsAt, INDIA) : "",
    active: p?.active ?? true,
  });
  const [pictures, setPictures] = useState<Picture[]>(
    p?.imageFileId ? [{ fileId: p.imageFileId, url: p.imageUrl }] : [],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch });
  const save = useAction(
    () => {
      const body = {
        title: form.title.trim(),
        body: form.body.trim(),
        packageId: form.packageId || null,
        imageFileId: pictures[0]?.fileId ?? null,
        startsAt: instant(form.from, "00:00", INDIA),
        endsAt: instant(form.to, "23:59", INDIA),
        active: form.active,
      };
      return p
        ? take(api.PATCH("/api/v1/admin/promotions/{id}", { params: { path: { id: p.id } }, body }))
        : take(api.POST("/api/v1/admin/promotions", { body }));
    },
    {
      refresh,
      done: p ? "Saved" : "Promotion added",
      onDone,
      onError: (e) => {
        setErrors(e.fields);
        return Object.keys(e.fields).length > 0;
      },
    },
  );
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <TextField
        label="Title"
        maxLength={120}
        value={form.title}
        error={errors.title}
        onChange={(e) => set({ title: e.target.value })}
      />
      <TextArea
        label="Text"
        rows={2}
        maxLength={400}
        value={form.body}
        error={errors.body}
        onChange={(e) => set({ body: e.target.value })}
      />
      <SelectField
        label="Leads to this package (optional)"
        value={form.packageId}
        error={errors.packageId}
        onChange={(e) => set({ packageId: e.target.value })}
      >
        <option value="">No package</option>
        {packages.map((x) => (
          <option key={x.id} value={x.id}>
            {x.title}
          </option>
        ))}
      </SelectField>
      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="First day"
          type="date"
          value={form.from}
          error={errors.startsAt}
          onChange={(e) => set({ from: e.target.value })}
        />
        <TextField
          label="Last day"
          type="date"
          min={form.from}
          value={form.to}
          error={errors.endsAt}
          onChange={(e) => set({ to: e.target.value })}
        />
      </div>
      <ImagePicker label="Photo" value={pictures} onChange={setPictures} />
      <Checkbox label="Switched on" checked={form.active} onChange={(e) => set({ active: e.target.checked })} />
      <div className="flex gap-3 [&>*]:flex-1">
        <Button onClick={onDone}>Go back</Button>
        <Button
          type="submit"
          kind="primary"
          busy={save.isPending}
          disabled={!form.title.trim() || !form.from || !form.to}
        >
          {p ? "Save changes" : "Add promotion"}
        </Button>
      </div>
    </form>
  );
}
