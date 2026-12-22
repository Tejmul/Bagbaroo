"use client";

import { useState, type ReactNode } from "react";
import { ActionBanner } from "@/components/ui/action-banner";
import { Button, Why } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { ChoiceTiles } from "@/components/ui/choice-tile";
import { DataTable } from "@/components/ui/data-table";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Checkbox, SelectField, TextArea, TextField } from "@/components/ui/field";
import { FilterChips } from "@/components/ui/filter-chips";
import { RouteLine } from "@/components/ui/route-line";
import { EmptyState, ErrorState, Loading } from "@/components/ui/states";
import { StatusChip, type Chip } from "@/components/ui/status-chip";
import { Stepper } from "@/components/ui/stepper";
import { Tabs, useTab } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";

const COLOURS = [
  "bg-brand",
  "bg-brand-deep",
  "bg-brand-tint",
  "bg-primary-action",
  "bg-ink",
  "bg-muted",
  "bg-line",
  "bg-page",
  "bg-surface",
  "bg-success",
  "bg-danger",
  "bg-waiting",
];
const SIZES = ["text-hero", "text-h1", "text-h2", "text-h3", "text-lead", "text-body", "text-small", "text-caption"];
const CHIPS: Chip[] = ["Draft", "Waiting", "Your move", "Confirmed", "On trip", "Done", "Closed"];
const TABS = [
  { key: "one", label: "Trip" },
  { key: "two", label: "Quotations", count: 2 },
];

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid gap-4 border-t border-line py-6">
    <h2 className="text-h3 font-semibold">{title}</h2>
    {children}
  </section>
);

/** Every shared component in the real colours and type (PLAN.md phase 0). */
export function Gallery() {
  const [tile, setTile] = useState("4");
  const [count, setCount] = useState(2);
  const [filter, setFilter] = useState<string>();
  const [dialog, setDialog] = useState<"plain" | "danger" | null>(null);
  const tab = useTab(TABS);
  return (
    <main id="main" className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="display text-h1">Component gallery</h1>
      <Part title="Colours">
        <ul className="grid grid-cols-3 gap-3 md:grid-cols-6">
          {COLOURS.map((c) => (
            <li key={c} className="text-caption">
              <span className={`mb-1 block h-12 rounded-control border border-line ${c}`} />
              {c.slice(3)}
            </li>
          ))}
        </ul>
      </Part>
      <Part title="Type">
        {SIZES.map((s) => (
          <p key={s} className={`${s} ${["text-hero", "text-h1", "text-h2"].includes(s) ? "display" : ""}`}>
            Goa to Bali, 14 Feb 2027 ₹1,38,500
          </p>
        ))}
      </Part>
      <Part title="Buttons">
        <div className="flex flex-wrap gap-3">
          <Button kind="primary">Send request</Button>
          <Button>Save draft</Button>
          <Button kind="quiet">Go back</Button>
          <Button kind="danger" onClick={() => setDialog("danger")}>
            Cancel request
          </Button>
          <Button disabled>Disabled</Button>
          <Button busy>Saving</Button>
        </div>
        <Why show>A disabled button says why.</Why>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setDialog("plain")}>Open dialog</Button>
          <Button onClick={() => toast("Saved")}>Show message</Button>
        </div>
      </Part>
      <Part title="Choice tiles and stepper">
        <ChoiceTiles
          legend="Hotel"
          showLegend
          className="grid-cols-3"
          value={tile}
          onChange={setTile}
          choices={[
            { value: "3", title: "3-star" },
            { value: "4", title: "4-star", text: "₹6,000 a night" },
            { value: "5", title: "5-star", disabled: true, text: "Full" },
          ]}
        />
        <Stepper label="Adults" hint="12 years and older" value={count} min={1} onChange={setCount} />
      </Part>
      <Part title="Fields">
        <TextField label="Name" hint="As in the passport" />
        <TextField label="Phone number" error="Enter a phone number with 10 digits." />
        <SelectField label="Time">
          <option>06:30</option>
        </SelectField>
        <TextArea label="Message" rows={3} />
        <Checkbox label="I accept the terms and conditions" />
      </Part>
      <Part title="Status">
        <div className="flex flex-wrap gap-2">
          {CHIPS.map((c) => (
            <StatusChip key={c} chip={c} />
          ))}
        </div>
        <ActionBanner
          chip="Your move"
          title="Your quotation is ready"
          action={<Button kind="primary">View quotation</Button>}
        >
          Look at it and tell us what you think.
        </ActionBanner>
        <RouteLine
          stops={["Sent", "Quotation", "Decision", "Payment", "Trip"]}
          at={2}
          yourMove
          note="Your move: orange"
        />
        <RouteLine
          stops={["Sent", "Quotation", "Decision", "Payment", "Trip"]}
          at={3}
          note="Waiting for someone else: lagoon"
        />
      </Part>
      <Part title="Tabs, filters and table">
        <Tabs label="Example" tabs={TABS} current={tab} />
        <FilterChips
          label="Show only"
          options={[
            { key: "a", words: "Waiting" },
            { key: "b", words: "Done" },
          ]}
          value={filter}
          onChange={setFilter}
        />
        <DataTable
          caption="Example"
          rows={[
            { id: "1", place: "Goa", price: "₹85,000" },
            { id: "2", place: "Bali", price: "₹1,38,500" },
          ]}
          rowKey={(r) => r.id}
          columns={[
            { head: "Destination", main: true, cell: (r) => r.place },
            { head: "Price", right: true, cell: (r) => r.price },
          ]}
        />
      </Part>
      <Part title="Loading, empty and error">
        <Loading />
        <EmptyState action={<Button>Start a trip</Button>}>You have no trips yet.</EmptyState>
        <ErrorState error={new Error("example")} onRetry={() => toast("Tried again")} />
      </Part>
      <Card>
        <CardTitle>Card</CardTitle>
        <p>Text on a card.</p>
      </Card>
      <ConfirmDialog
        open={dialog !== null}
        danger={dialog === "danger"}
        onClose={() => setDialog(null)}
        title="Cancel this request?"
        action="Cancel request"
        onConfirm={() => setDialog(null)}
      >
        <p>Vendors stop working on it. You can send a new request later.</p>
      </ConfirmDialog>
    </main>
  );
}
