"use client";

import { useState } from "react";
import { BackLink } from "@/components/layout/back-link";
import { PageHeader } from "@/components/layout/shell";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, Facts } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { ConfirmDialog } from "@/components/ui/dialog";
import { ShowMore } from "@/components/ui/more";
import { SearchBox } from "@/components/ui/search";
import { EmptyState, Loaded, RowsSkeleton } from "@/components/ui/states";
import { adminStateWords, type AdminTrip } from "@/features/trips/status";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Dto } from "@/lib/api/types";
import { date, phone } from "@/lib/format";
import { useAdminUser, useAdminUsers } from "./data";

const small = "min-h-9 whitespace-nowrap px-3 text-small pointer-coarse:min-h-11 max-md:min-h-11";
const path = (id: string) => ({ params: { path: { id } } });

/** A15 */
export function AdminUsers() {
  const [q, setQ] = useState("");
  const users = useAdminUsers(q);
  return (
    <>
      <PageHeader title="Users" />
      <div className="grid gap-4">
        <SearchBox label="Find by name or phone" onSearch={setQ} />
        <Loaded query={users} skeleton={<RowsSkeleton />}>
          {({ pages }) => {
            const rows = pages.flatMap((p) => p.items);
            if (!rows.length) return <EmptyState>{q ? "Nobody matches." : "Nobody has signed in yet."}</EmptyState>;
            return (
              <>
                <DataTable
                  caption="Users"
                  rows={rows}
                  rowKey={(u) => u.id}
                  columns={[
                    { head: "Name", main: true, cell: (u) => u.displayName || "No name yet" },
                    { head: "Phone", cell: (u) => <span className="tabular">{phone(u.phone)}</span> },
                    { head: "Trips", right: true, cell: (u) => u.trips },
                    { head: "Joined", cell: (u) => date(u.joinedAt) },
                    {
                      head: "Account",
                      cell: (u) =>
                        u.status === "blocked" ? <span className="font-semibold text-danger">Blocked</span> : "Active",
                    },
                  ]}
                  action={(u) => (
                    <ButtonLink
                      href={`/admin/users/${u.id}`}
                      className={small}
                      aria-label={`Open ${u.displayName || phone(u.phone)}`}
                    >
                      Open
                    </ButtonLink>
                  )}
                />
                <ShowMore query={users} />
              </>
            );
          }}
        </Loaded>
      </div>
    </>
  );
}

/** A16 */
export const AdminUserPage = ({ id }: { id: string }) => (
  <Loaded query={useAdminUser(id)}>{(u) => <UserView u={u} />}</Loaded>
);

function UserView({ u }: { u: Dto<"AdminUserDto"> }) {
  const [asking, setAsking] = useState(false);
  const options = { refresh: [["admin-users"]], onDone: () => setAsking(false) };
  const block = useAction(() => take(api.POST("/api/v1/admin/users/{id}/block", path(u.id))), {
    ...options,
    done: "User blocked",
  });
  const unblock = useAction(() => take(api.POST("/api/v1/admin/users/{id}/unblock", path(u.id))), {
    ...options,
    done: "User unblocked",
  });
  const name = u.displayName || "this user";
  return (
    <>
      <PageHeader back={<BackLink href="/admin/users">Users</BackLink>} title={u.displayName || "No name yet"}>
        {u.status === "blocked" ? (
          <Button busy={unblock.isPending} onClick={() => unblock.mutate()}>
            Unblock user
          </Button>
        ) : (
          <Button kind="danger" onClick={() => setAsking(true)}>
            Block user
          </Button>
        )}
      </PageHeader>
      <div className="grid gap-5">
        <Card>
          <Facts
            items={[
              ["Phone", phone(u.phone)],
              ["Joined", date(u.joinedAt)],
              ["Account", u.status === "blocked" ? "Blocked" : "Active"],
            ]}
          />
        </Card>
        <h2 className="text-lead font-semibold">Trips</h2>
        {u.requests.length ? (
          <DataTable
            caption="Trips"
            rows={u.requests}
            rowKey={(r) => r.id}
            columns={[
              { head: "Reference", cell: (r) => <span className="font-mono">{r.reference}</span> },
              { head: "Destination", main: true, cell: (r) => r.destination || "Not chosen" },
              { head: "Starts", cell: (r) => (r.departAt ? date(r.departAt) : "Not chosen") },
              { head: "Status", cell: (r) => adminStateWords(r.status as AdminTrip["status"]) },
            ]}
            action={(r) => (
              <ButtonLink href={`/admin/requests/${r.id}`} className={small} aria-label={`Open ${r.reference}`}>
                Open
              </ButtonLink>
            )}
          />
        ) : (
          <EmptyState>No trips yet.</EmptyState>
        )}
      </div>
      <ConfirmDialog
        open={asking}
        danger
        onClose={() => setAsking(false)}
        title={`Block ${name}?`}
        action="Block user"
        busy={block.isPending}
        onConfirm={() => block.mutate()}
      >
        <p>They are signed out at once and cannot sign in with this number. Their trips stay as they are.</p>
      </ConfirmDialog>
    </>
  );
}
