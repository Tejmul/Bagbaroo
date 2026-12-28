"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/layout/shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextField } from "@/components/ui/field";
import { Loaded } from "@/components/ui/states";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Dto } from "@/lib/api/types";
import { renameProfile, signOut } from "@/lib/auth/session";
import { phone } from "@/lib/format";
import { isPersonName } from "@/lib/names";
import { useMe } from "./data";

/** U14 */
export function Account() {
  const router = useRouter();
  const leave = useAction(signOut, { onDone: () => router.replace("/") });
  return (
    <div className="mx-auto max-w-[560px]">
      <PageHeader title="Account" />
      <div className="grid gap-6">
        <Loaded query={useMe()}>{(me) => <Details me={me} />}</Loaded>
        <Button busy={leave.isPending} onClick={() => leave.mutate()}>
          Sign out
        </Button>
      </div>
    </div>
  );
}

function Details({ me }: { me: Dto<"MeDto"> }) {
  const [name, setName] = useState(me.displayName);
  const [error, setError] = useState("");
  const save = useAction(() => take(api.PATCH("/api/v1/me", { body: { displayName: name.trim() } })), {
    refresh: [["me"]],
    done: "Saved",
    onDone: (m) => renameProfile(m.displayName),
    onError: (e) => {
      setError(e.fields.displayName ?? "");
      return !!e.fields.displayName;
    },
  });
  return (
    <Card>
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!isPersonName(name)) setError("Enter your name, in letters only.");
          else save.mutate();
        }}
      >
        <TextField
          label="Name"
          value={name}
          maxLength={80}
          autoComplete="name"
          error={error}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
        />
        <div>
          <p className="font-semibold">Phone number</p>
          <p className="tabular">{phone(me.phone)}</p>
          <p className="text-small text-muted">You sign in with this number, so it cannot be changed here.</p>
        </div>
        <Button type="submit" kind="primary" busy={save.isPending} disabled={name.trim() === me.displayName}>
          Save changes
        </Button>
      </form>
    </Card>
  );
}
