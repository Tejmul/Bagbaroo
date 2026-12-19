"use client";

import { useState } from "react";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/shell";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardTitle, Facts } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { ConfirmDialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { EmptyState, Loaded } from "@/components/ui/states";
import { Tabs, useTab } from "@/components/ui/tabs";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Dto } from "@/lib/api/types";
import { date, dateTime, phone } from "@/lib/format";
import { useApplications, useDestinations, useInvitations, useVendor, useVendors } from "./data";
import { PickDestinations } from "./pick";

const small = "min-h-9 whitespace-nowrap px-3 text-small pointer-coarse:min-h-11 max-md:min-h-11";
const path = (id: string) => ({ params: { path: { id } } });

const TABS = [
  { key: "active", label: "Active" },
  { key: "invited", label: "Invited" },
  { key: "applications", label: "Applications" },
  { key: "pending", label: "To approve" },
  { key: "suspended", label: "Suspended" },
] as const;

/** A17, with A19 as its dialog */
export function AdminVendors() {
  const tab = useTab(TABS) as (typeof TABS)[number]["key"];
  const [inviting, setInviting] = useState(false);
  const counts: Partial<Record<string, number>> = {
    active: useVendors("active").data?.items.length,
    invited: useInvitations().data?.items.length,
    applications: useApplications().data?.items.length,
    pending: useVendors("pending").data?.items.length,
    suspended: useVendors("suspended").data?.items.length,
  };
  return (
    <>
      <PageHeader title="Vendors">
        <Button kind="primary" onClick={() => setInviting(true)}>
          Invite vendor
        </Button>
      </PageHeader>
      <div className="grid gap-5">
        <Tabs label="Vendors" current={tab} tabs={TABS.map((t) => ({ ...t, count: counts[t.key] }))} />
        {tab === "invited" ? (
          <Invited />
        ) : tab === "applications" ? (
          <Applications />
        ) : (
          <VendorTable key={tab} status={tab} />
        )}
      </div>
      {inviting && <Invite onClose={() => setInviting(false)} />}
    </>
  );
}

function Invite({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  const send = useAction(
    () => take(api.POST("/api/v1/admin/vendors/invitations", { body: { email: email.trim(), destinationIds: ids } })),
    {
      refresh: [["vendors"]],
      done: "Invitation sent",
      onDone: onClose,
      onError: (e) => {
        setError(e.fields.email ?? "");
        return !!e.fields.email;
      },
    },
  );
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title="Invite vendor"
      action="Send invitation"
      disabled={!email.trim()}
      busy={send.isPending}
      onConfirm={() => send.mutate()}
    >
      <p>They get an email with a link that works for 72 hours.</p>
      <TextField
        label="Email"
        type="email"
        value={email}
        error={error}
        onChange={(e) => {
          setEmail(e.target.value);
          setError("");
        }}
      />
      <PickDestinations value={ids} onChange={setIds} />
    </ConfirmDialog>
  );
}

function VendorTable({ status }: { status: "active" | "pending" | "suspended" }) {
  return (
    <Loaded query={useVendors(status)}>
      {({ items }) =>
        items.length ? (
          <DataTable
            caption="Vendors"
            rows={items}
            rowKey={(v) => v.id}
            columns={[
              { head: "Company", main: true, cell: (v) => v.companyName },
              { head: "Contact", cell: (v) => v.contactPerson },
              { head: "Destinations", cell: (v) => v.destinations.map((d) => d.name).join(", ") || "None" },
              { head: "Asked", right: true, cell: (v) => v.record.invited },
              { head: "Quoted", right: true, cell: (v) => v.record.quoted },
              { head: "Won", right: true, cell: (v) => v.record.won },
            ]}
            action={(v) => (
              <ButtonLink href={`/admin/vendors/${v.id}`} className={small} aria-label={`Open ${v.companyName}`}>
                {status === "pending" ? "Review" : "Open"}
              </ButtonLink>
            )}
          />
        ) : (
          <EmptyState>
            {
              {
                active: "No active vendors yet. Invite the first one.",
                pending: "Nobody is waiting for approval.",
                suspended: "No vendor is suspended.",
              }[status]
            }
          </EmptyState>
        )
      }
    </Loaded>
  );
}

function Invited() {
  const places = useDestinations().data?.items ?? [];
  const [removing, setRemoving] = useState<Dto<"VendorInvitationDto"> | null>(null);
  const resend = useAction((id: string) => take(api.POST("/api/v1/admin/vendors/invitations/{id}/resend", path(id))), {
    refresh: [["vendors"]],
    done: "Invitation sent again",
  });
  const remove = useAction((id: string) => take(api.DELETE("/api/v1/admin/vendors/invitations/{id}", path(id))), {
    refresh: [["vendors"]],
    done: "Invitation withdrawn",
    onDone: () => setRemoving(null),
  });
  return (
    <Loaded query={useInvitations()}>
      {({ items }) =>
        items.length ? (
          <>
            <DataTable
              caption="Invitations"
              rows={items}
              rowKey={(i) => i.id}
              columns={[
                { head: "Email", main: true, cell: (i) => i.email },
                {
                  head: "Destinations",
                  cell: (i) =>
                    places
                      .filter((p) => i.destinationIds.includes(p.id))
                      .map((p) => p.name)
                      .join(", ") || "None",
                },
                { head: "Link", cell: (i) => (i.expired ? "Expired" : `Works until ${dateTime(i.expiresAt)}`) },
              ]}
              action={(i) => (
                <span className="flex justify-end gap-2">
                  <Button
                    className={small}
                    busy={resend.isPending && resend.variables === i.id}
                    onClick={() => resend.mutate(i.id)}
                    aria-label={`Send again to ${i.email}`}
                  >
                    Send again
                  </Button>
                  <Button
                    kind="quiet"
                    className={small}
                    onClick={() => setRemoving(i)}
                    aria-label={`Withdraw the invitation for ${i.email}`}
                  >
                    Withdraw
                  </Button>
                </span>
              )}
            />
            <ConfirmDialog
              open={!!removing}
              danger
              onClose={() => setRemoving(null)}
              title="Withdraw this invitation?"
              action="Withdraw"
              busy={remove.isPending}
              onConfirm={() => remove.mutate(removing!.id)}
            >
              <p>The link sent to {removing?.email} stops working.</p>
            </ConfirmDialog>
          </>
        ) : (
          <EmptyState>No open invitations.</EmptyState>
        )
      }
    </Loaded>
  );
}

function Applications() {
  const [approving, setApproving] = useState<Dto<"PartnerApplicationDto"> | null>(null);
  const [rejecting, setRejecting] = useState<Dto<"PartnerApplicationDto"> | null>(null);
  const [ids, setIds] = useState<string[]>([]);
  const approve = useAction(
    () =>
      take(
        api.POST("/api/v1/admin/partner-applications/{id}/approve", {
          ...path(approving!.id),
          body: { destinationIds: ids },
        }),
      ),
    { refresh: [["vendors"]], done: "Invitation sent", onDone: () => setApproving(null) },
  );
  const reject = useAction(
    () => take(api.POST("/api/v1/admin/partner-applications/{id}/reject", path(rejecting!.id))),
    { refresh: [["vendors"]], done: "Application turned down", onDone: () => setRejecting(null) },
  );
  return (
    <Loaded query={useApplications()}>
      {({ items }) =>
        items.length ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {items.map((a) => (
              <Card key={a.id} className="grid content-between gap-4">
                <div className="grid gap-3">
                  <div>
                    <h2 className="text-lead font-semibold">{a.companyName}</h2>
                    <p className="text-small text-muted">Applied {date(a.createdAt)}</p>
                  </div>
                  <Facts
                    items={[
                      ["Contact", a.contactPerson],
                      ["Phone", phone(a.phone)],
                      ["Email", a.email],
                      ["Destinations", a.destinations],
                    ]}
                  />
                  {a.message && (
                    <p className="whitespace-pre-line break-words border-l-2 border-line pl-4">{a.message}</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-3">
                  <Button
                    onClick={() => {
                      setIds([]);
                      setApproving(a);
                    }}
                    aria-label={`Approve ${a.companyName}`}
                  >
                    Approve
                  </Button>
                  <Button kind="danger" onClick={() => setRejecting(a)} aria-label={`Turn down ${a.companyName}`}>
                    Turn down
                  </Button>
                </div>
              </Card>
            ))}
            <ConfirmDialog
              open={!!approving}
              onClose={() => setApproving(null)}
              title={`Approve ${approving?.companyName}?`}
              action="Send invitation"
              busy={approve.isPending}
              onConfirm={() => approve.mutate()}
            >
              <p>They get an invitation at {approving?.email} to create their account.</p>
              <PickDestinations value={ids} onChange={setIds} />
            </ConfirmDialog>
            <ConfirmDialog
              open={!!rejecting}
              danger
              onClose={() => setRejecting(null)}
              title={`Turn down ${rejecting?.companyName}?`}
              action="Turn down"
              busy={reject.isPending}
              onConfirm={() => reject.mutate()}
            >
              <p>The application leaves this list. We do not write to them.</p>
            </ConfirmDialog>
          </div>
        ) : (
          <EmptyState>No new applications.</EmptyState>
        )
      }
    </Loaded>
  );
}

const STATE = {
  invited: "Invited",
  pending: "Waiting for your approval",
  active: "Active",
  suspended: "Suspended",
} as const;

/** A18 */
export const AdminVendorPage = ({ id }: { id: string }) => (
  <Loaded query={useVendor(id)}>{(v) => <VendorView v={v} />}</Loaded>
);

function VendorView({ v }: { v: Dto<"AdminVendorDto"> }) {
  const [asking, setAsking] = useState(false);
  const [ids, setIds] = useState(v.destinations.map((d) => d.id));
  const options = { refresh: [["vendors"], ["admin-destinations"]] };
  const approve = useAction(() => take(api.POST("/api/v1/admin/vendors/{id}/approve", path(v.id))), {
    ...options,
    done: "Vendor approved",
  });
  const reactivate = useAction(() => take(api.POST("/api/v1/admin/vendors/{id}/reactivate", path(v.id))), {
    ...options,
    done: "Vendor is active again",
  });
  const suspend = useAction(() => take(api.POST("/api/v1/admin/vendors/{id}/suspend", path(v.id))), {
    ...options,
    done: "Vendor suspended",
    onDone: () => setAsking(false),
  });
  const save = useAction(
    () => take(api.PUT("/api/v1/admin/vendors/{id}/destinations", { ...path(v.id), body: { destinationIds: ids } })),
    { ...options, done: "Saved" },
  );
  const changed =
    [...ids].sort().join() !==
    v.destinations
      .map((d) => d.id)
      .sort()
      .join();
  return (
    <>
      <PageHeader
        back={<BackLink href="/admin/vendors">Vendors</BackLink>}
        title={v.companyName}
        note={STATE[v.status]}
      >
        {v.status === "pending" && (
          <Button kind="primary" busy={approve.isPending} onClick={() => approve.mutate()}>
            Approve
          </Button>
        )}
        {v.status === "suspended" && (
          <Button kind="primary" busy={reactivate.isPending} onClick={() => reactivate.mutate()}>
            Make active again
          </Button>
        )}
        {v.status === "active" && (
          <Button kind="danger" onClick={() => setAsking(true)}>
            Suspend
          </Button>
        )}
      </PageHeader>
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <div className="grid gap-5">
          <Card>
            <CardTitle>Company</CardTitle>
            <Facts
              items={[
                ["Contact", v.contactPerson],
                ["Phone", phone(v.contactPhone)],
                ["Email", v.email],
                ["Joined", date(v.joinedAt)],
              ]}
            />
          </Card>
          <Card>
            <CardTitle>Their record</CardTitle>
            <dl className="flex gap-10">
              {(
                [
                  ["Asked", v.record.invited],
                  ["Quoted", v.record.quoted],
                  ["Won", v.record.won],
                ] as const
              ).map(([label, n]) => (
                <div key={label}>
                  <dt className="text-small text-muted">{label}</dt>
                  <dd className="price text-h3">{n}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
        <Card className="grid gap-4">
          <PickDestinations value={ids} onChange={setIds} />
          <Button
            className="justify-self-start"
            disabled={!changed}
            busy={save.isPending}
            onClick={() => save.mutate()}
          >
            Save destinations
          </Button>
        </Card>
      </div>
      <ConfirmDialog
        open={asking}
        danger
        onClose={() => setAsking(false)}
        title={`Suspend ${v.companyName}?`}
        action="Suspend"
        busy={suspend.isPending}
        onConfirm={() => suspend.mutate()}
      >
        <p>
          They are signed out at once and get no new requests. Trips they already run stay with them until you choose
          another vendor.
        </p>
      </ConfirmDialog>
    </>
  );
}
