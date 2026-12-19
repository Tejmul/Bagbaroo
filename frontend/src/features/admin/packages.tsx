"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/shell";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, FieldError, SelectField, TextArea, TextField } from "@/components/ui/field";
import { EmptyState, Loaded } from "@/components/ui/states";
import { PackageDetails } from "@/features/catalogue/package-details";
import { ImagePicker, type Picture } from "@/features/files/image-picker";
import { RupeeInput } from "@/features/quotation/quotation-editor";
import { RichTextEditor } from "@/features/quotation/rich-text-editor";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Dto } from "@/lib/api/types";
import { date, rupees } from "@/lib/format";
import { useDestinations, usePackage, usePackages } from "./data";

type Package = Dto<"AdminPackageDto">;
const STATE: Record<Package["status"], string> = { draft: "Draft", published: "Published", archived: "Not shown" };
const refresh = [["admin-packages"], ["admin-destinations"]];

/** A10 */
export function AdminPackages() {
  const [making, setMaking] = useState(false);
  return (
    <>
      <PageHeader title="Packages">
        <Button kind="primary" onClick={() => setMaking(true)}>
          New package
        </Button>
      </PageHeader>
      <Loaded query={usePackages()}>
        {({ items }) =>
          items.length ? (
            <DataTable
              caption="Packages"
              rows={items}
              rowKey={(p) => p.id}
              columns={[
                { head: "Title", main: true, cell: (p) => p.title },
                { head: "Destination", cell: (p) => p.destination.name },
                {
                  head: "3-star rate",
                  right: true,
                  cell: (p) => (p.rateAdultNight3Star ? rupees(p.rateAdultNight3Star) : "Not set"),
                },
                { head: "On the home page", cell: (p) => (p.featured ? "Yes" : "No") },
                { head: "Status", cell: (p) => STATE[p.status] },
                { head: "Changed", cell: (p) => date(p.updatedAt) },
              ]}
              action={(p) => (
                <ButtonLink
                  href={`/admin/packages/${p.id}`}
                  className="min-h-9 px-3 text-small max-md:min-h-11"
                  aria-label={`Edit ${p.title}`}
                >
                  Edit
                </ButtonLink>
              )}
            />
          ) : (
            <EmptyState>No packages yet. A package gives travellers a price before they send a request.</EmptyState>
          )
        }
      </Loaded>
      {making && <NewPackage onClose={() => setMaking(false)} />}
    </>
  );
}

function NewPackage({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [destinationId, setDestination] = useState("");
  const make = useAction(
    () => take(api.POST("/api/v1/admin/packages", { body: { title: title.trim(), destinationId } })),
    { refresh, onDone: (p) => router.push(`/admin/packages/${p.id}`) },
  );
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title="New package"
      action="Create draft"
      busy={make.isPending}
      disabled={!title.trim() || !destinationId}
      onConfirm={() => make.mutate()}
    >
      <TextField
        label="Title"
        hint="For example: Bali, Ubud and the coast"
        maxLength={120}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <DestinationSelect value={destinationId} onChange={setDestination} />
    </ConfirmDialog>
  );
}

function DestinationSelect({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (id: string) => void;
  error?: string;
}) {
  const items = useDestinations().data?.items ?? [];
  return (
    <SelectField label="Destination" value={value} error={error} onChange={(e) => onChange(e.target.value)}>
      {!value && <option value="">Choose a destination</option>}
      {items.map((d) => (
        <option key={d.id} value={d.id}>
          {d.name}, {d.country}
        </option>
      ))}
    </SelectField>
  );
}

const RATES = [
  ["rateAdultNight3Star", "Adult, 3-star"],
  ["rateAdultNight4Star", "Adult, 4-star"],
  ["rateAdultNight5Star", "Adult, 5-star"],
  ["rateChildNight", "Child"],
  ["rateBreakfast", "Breakfast, per person"],
  ["rateLunch", "Lunch, per person"],
  ["rateDinner", "Dinner, per person"],
] as const;

/** A11 */
export const PackageEditorPage = ({ id }: { id: string }) => (
  <Loaded query={usePackage(id)}>{(p) => <PackageEditor key={p.id} p={p} />}</Loaded>
);

function PackageEditor({ p }: { p: Package }) {
  const [form, setForm] = useState({
    destinationId: p.destination.id,
    title: p.title,
    summary: p.summary,
    itinerary: p.itinerary,
    inclusions: p.inclusions,
    exclusions: p.exclusions,
    featured: p.featured,
    rateAdultNight3Star: p.rateAdultNight3Star,
    rateAdultNight4Star: p.rateAdultNight4Star,
    rateAdultNight5Star: p.rateAdultNight5Star,
    rateChildNight: p.rateChildNight,
    rateBreakfast: p.rateBreakfast,
    rateLunch: p.rateLunch,
    rateDinner: p.rateDinner,
  });
  const [places, setPlaces] = useState(p.places.join(", "));
  const [images, setImages] = useState<Picture[]>(p.images);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dialog, setDialog] = useState<"look" | "hide" | null>(null);
  const set = (patch: Partial<typeof form>) => {
    setForm({ ...form, ...patch });
    setDirty(true);
  };
  const path = { params: { path: { id: p.id } } };
  const placeList = places
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  const write = () =>
    take(
      api.PATCH("/api/v1/admin/packages/{id}", {
        ...path,
        body: { ...form, title: form.title.trim(), places: placeList, imageFileIds: images.map((i) => i.fileId) },
      }),
    );
  const options = {
    refresh,
    onDone: () => {
      setDirty(false);
      setErrors({});
    },
    onError: (e: { fields: Record<string, string> }) => setErrors(e.fields),
  };
  const save = useAction(write, { ...options, done: "Saved" });
  const publish = useAction(
    async () => {
      await write();
      return take(api.POST("/api/v1/admin/packages/{id}/publish", path));
    },
    { ...options, done: "Package published" },
  );
  const archive = useAction(() => take(api.POST("/api/v1/admin/packages/{id}/archive", path)), {
    refresh,
    done: "Travellers no longer see this package",
    onDone: () => setDialog(null),
  });
  const live = p.status === "published";
  return (
    <>
      <PageHeader
        back={<BackLink href="/admin/packages">Packages</BackLink>}
        title={form.title || "Package"}
        note={`${STATE[p.status]}${dirty ? " · changes not saved yet" : ""}`}
      >
        <Button onClick={() => setDialog("look")}>Preview</Button>
        {!live && (
          <Button busy={save.isPending} disabled={!dirty} onClick={() => save.mutate()}>
            Save draft
          </Button>
        )}
        {live ? (
          <Button kind="primary" busy={save.isPending} disabled={!dirty} onClick={() => save.mutate()}>
            Save changes
          </Button>
        ) : (
          <Button kind="primary" busy={publish.isPending} onClick={() => publish.mutate()}>
            Publish
          </Button>
        )}
      </PageHeader>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <div className="grid gap-5">
          <Card className="grid gap-5">
            <TextField
              label="Title"
              maxLength={120}
              value={form.title}
              error={errors.title}
              onChange={(e) => set({ title: e.target.value })}
            />
            <DestinationSelect
              value={form.destinationId}
              error={errors.destinationId}
              onChange={(destinationId) => set({ destinationId })}
            />
            <TextArea
              label="Summary"
              hint="One or two sentences, shown under the title"
              rows={2}
              maxLength={500}
              value={form.summary}
              error={errors.summary}
              onChange={(e) => set({ summary: e.target.value })}
            />
            <TextField
              label="Places"
              hint="Separated by commas: Ubud, Kuta, Nusa Penida"
              value={places}
              error={errors.places}
              onChange={(e) => {
                setPlaces(e.target.value);
                setDirty(true);
              }}
            />
          </Card>
          <Card className="grid gap-5">
            {(
              [
                ["itinerary", "Day by day"],
                ["inclusions", "What is included"],
                ["exclusions", "What is not included"],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="grid gap-2">
                <h2 className="font-semibold">{label}</h2>
                <RichTextEditor label={label} value={form[key]} onChange={(doc) => set({ [key]: doc })} />
                <FieldError>{errors[key]}</FieldError>
              </div>
            ))}
          </Card>
        </div>
        <div className="grid gap-5">
          <Card>
            <CardTitle>Rates per night, in ₹</CardTitle>
            <div className="grid gap-3">
              {RATES.map(([key, label]) => (
                <Field
                  key={key}
                  label={label}
                  error={errors[key]}
                  className="grid-cols-[minmax(0,1fr)_9rem] items-center [&>[role=alert]]:col-span-2"
                >
                  {(a) => <RupeeInput {...a} value={form[key]} onChange={(v) => set({ [key]: v })} />}
                </Field>
              ))}
            </div>
            <p className="mt-3 text-small text-muted">
              The website works out a trip&apos;s price from these. Infants travel free.
            </p>
          </Card>
          <Card>
            <ImagePicker
              label="Photos"
              max={12}
              value={images}
              onChange={(v) => {
                setImages(v);
                setDirty(true);
              }}
            />
          </Card>
          <Card className="grid gap-3">
            <Checkbox
              label="Show on the home page"
              checked={form.featured}
              onChange={(e) => set({ featured: e.target.checked })}
            />
            {live && (
              <Button kind="danger" className="justify-self-start" onClick={() => setDialog("hide")}>
                Stop showing
              </Button>
            )}
          </Card>
        </div>
      </div>
      <Dialog
        open={dialog === "look"}
        onClose={() => setDialog(null)}
        title="How travellers see it"
        className="w-[min(70rem,calc(100vw-2rem))]"
      >
        <PackageDetails
          p={{
            ...form,
            places: placeList,
            imageUrls: images.flatMap((i) => i.url ?? []),
            fromRate: { amount: form.rateAdultNight3Star, currency: "INR" },
          }}
        />
      </Dialog>
      <ConfirmDialog
        open={dialog === "hide"}
        danger
        onClose={() => setDialog(null)}
        title="Stop showing this package?"
        action="Stop showing"
        busy={archive.isPending}
        onConfirm={() => archive.mutate()}
      >
        <p>Travellers can no longer choose it. Requests that were already sent keep their price.</p>
      </ConfirmDialog>
    </>
  );
}
