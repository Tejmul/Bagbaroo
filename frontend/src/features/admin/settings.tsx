"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { PageHeader } from "@/components/layout/shell";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Checkbox, TextField } from "@/components/ui/field";
import { Loaded } from "@/components/ui/states";
import { Tabs, useTab } from "@/components/ui/tabs";
import { PasswordField } from "@/features/auth/password-field";
import { RichTextEditor } from "@/features/quotation/rich-text-editor";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Dto } from "@/lib/api/types";
import { ago, date, plural } from "@/lib/format";
import { useSettings } from "./data";

const TABS = [
  { key: "rules", label: "Deadlines and notice" },
  { key: "policies", label: "Policies" },
  { key: "security", label: "Sign-in and security" },
] as const;

/** A21 */
export function SettingsPage() {
  const tab = useTab(TABS);
  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" />
      <div className="grid gap-5">
        <Tabs label="Settings" tabs={[...TABS]} current={tab} />
        {tab === "rules" && <RulesPanel />}
        {tab === "policies" && <Policies />}
        {tab === "security" && <Security />}
      </div>
    </div>
  );
}
const RulesPanel = () => <Loaded query={useSettings()}>{(s) => <Rules s={s} />}</Loaded>;

const HOURS = [
  ["quoteDeadlineHours", "Time for vendors to send a quotation", 1, 720],
  ["quotationValidityHours", "How long a quotation is valid", 1, 720],
  ["minimumNoticeHours", "Shortest notice before a trip starts", 0, 8760],
] as const;

function Rules({ s }: { s: Dto<"SettingsDto"> }) {
  const [form, setForm] = useState({
    quoteDeadlineHours: String(s.quoteDeadlineHours),
    quotationValidityHours: String(s.quotationValidityHours),
    minimumNoticeHours: String(s.minimumNoticeHours),
  });
  const [hold, setHold] = useState(s.holdRequestsForApproval);
  const save = useAction(
    () =>
      take(
        api.PATCH("/api/v1/admin/settings", {
          body: {
            quoteDeadlineHours: Number(form.quoteDeadlineHours),
            quotationValidityHours: Number(form.quotationValidityHours),
            minimumNoticeHours: Number(form.minimumNoticeHours),
            holdRequestsForApproval: hold,
          },
        }),
      ),
    { refresh: [["settings"], ["availability"]], done: "Saved" },
  );
  const problem = (key: (typeof HOURS)[number][0], min: number, max: number) => {
    const n = Number(form[key]);
    return form[key] !== "" && Number.isInteger(n) && n >= min && n <= max
      ? undefined
      : `Enter a whole number from ${min} to ${max}.`;
  };
  return (
    <Card>
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        {HOURS.map(([key, label, min, max]) => (
          <TextField
            key={key}
            label={`${label}, in hours`}
            hint={
              Number(form[key]) >= 24
                ? `That is ${plural(Math.round((Number(form[key]) / 24) * 10) / 10, "day")}.`
                : undefined
            }
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            className="[&_input]:max-w-32"
            value={form[key]}
            error={problem(key, min, max)}
            onChange={(e) => setForm({ ...form, [key]: e.target.value })}
          />
        ))}
        <Checkbox
          label="Let me check every request before vendors see it"
          hint="Off: a request goes to the vendors of the destination straight away."
          checked={hold}
          onChange={(e) => setHold(e.target.checked)}
        />
        <Button
          type="submit"
          kind="primary"
          className="justify-self-start"
          busy={save.isPending}
          disabled={HOURS.some(([key, , min, max]) => problem(key, min, max))}
        >
          Save changes
        </Button>
      </form>
    </Card>
  );
}

const POLICIES = [
  ["terms", "Terms and conditions"],
  ["privacy", "Privacy"],
  ["cancellation", "Cancellation policy"],
] as const;
function Policies() {
  return POLICIES.map(([kind, title]) => <Policy key={kind} kind={kind} title={title} />);
}
function Policy({ kind, title }: { kind: Dto<"PolicyDto">["kind"]; title: string }) {
  const policy = useQuery({
    queryKey: ["policies", kind],
    queryFn: () => take(api.GET("/api/v1/public/policies/{kind}", { params: { path: { kind } } })),
  });
  return (
    <Card>
      <Loaded query={policy}>{(p) => <PolicyForm p={p} title={title} />}</Loaded>
    </Card>
  );
}
function PolicyForm({ p, title }: { p: Dto<"PolicyDto">; title: string }) {
  const [doc, setDoc] = useState(p.doc);
  const save = useAction(
    () => take(api.PUT("/api/v1/admin/policies/{kind}", { params: { path: { kind: p.kind } }, body: { doc } })),
    { refresh: [["policies"]], done: "Saved. Travellers see it within a minute." },
  );
  return (
    <div className="grid gap-3">
      <CardTitle aside={p.updatedAt && <span className="text-small text-muted">Last changed {date(p.updatedAt)}</span>}>
        {title}
      </CardTitle>
      <RichTextEditor label={title} value={doc} onChange={setDoc} />
      <Button
        className="justify-self-start"
        busy={save.isPending}
        disabled={doc === p.doc}
        onClick={() => save.mutate()}
        aria-label={`Save: ${title}`}
      >
        Save
      </Button>
    </div>
  );
}

function Security() {
  return (
    <>
      <NewPassword />
      <NewAuthenticator />
      <Sessions />
    </>
  );
}

function useErrors() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  return {
    errors,
    clear: () => setErrors({}),
    onError: (e: { fields: Record<string, string> }) => {
      setErrors(e.fields);
      return Object.keys(e.fields).length > 0;
    },
  };
}

function NewPassword() {
  const empty = { currentPassword: "", newPassword: "", totpCode: "" };
  const [form, setForm] = useState(empty);
  const { errors, clear, onError } = useErrors();
  const save = useAction(() => take(api.POST("/api/v1/admin/account/password", { body: form })), {
    refresh: [["sessions"]],
    done: "Password changed. Other devices were signed out.",
    onDone: () => {
      setForm(empty);
      clear();
    },
    onError,
  });
  return (
    <Card>
      <CardTitle>Password</CardTitle>
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <PasswordField
          label="Current password"
          autoComplete="current-password"
          value={form.currentPassword}
          error={errors.currentPassword}
          onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
        />
        <PasswordField
          label="New password"
          hint="At least 10 characters"
          autoComplete="new-password"
          value={form.newPassword}
          error={errors.newPassword}
          onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
        />
        <TextField
          label="Authenticator code"
          autoComplete="one-time-code"
          maxLength={20}
          className="[&_input]:max-w-48"
          value={form.totpCode}
          error={errors.totpCode}
          onChange={(e) => setForm({ ...form, totpCode: e.target.value })}
        />
        <Button
          type="submit"
          className="justify-self-start"
          busy={save.isPending}
          disabled={!form.currentPassword || form.newPassword.length < 10 || form.totpCode.length < 6}
        >
          Change password
        </Button>
      </form>
    </Card>
  );
}

function NewAuthenticator() {
  const [asking, setAsking] = useState(false);
  const [form, setForm] = useState({ currentPassword: "", totpCode: "" });
  const [made, setMade] = useState<Dto<"NewTotpDto"> | null>(null);
  const { errors, onError } = useErrors();
  const reset = useAction(() => take(api.POST("/api/v1/admin/account/totp/reset", { body: form })), {
    onDone: (t) => {
      setMade(t);
      setAsking(false);
      setForm({ currentPassword: "", totpCode: "" });
    },
    onError,
  });
  return (
    <Card>
      <CardTitle>Authenticator app</CardTitle>
      <p className="text-muted">
        Set up a new app if you change phones or think someone has seen your codes. Your old app and recovery codes stop
        working.
      </p>
      <Button className="mt-4" onClick={() => setAsking(true)}>
        Set up a new authenticator
      </Button>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title="Set up a new authenticator?"
        action="Set up"
        busy={reset.isPending}
        disabled={!form.currentPassword || form.totpCode.length < 6}
        onConfirm={() => reset.mutate()}
      >
        <p>Your current app stops working at once. Have your new app ready.</p>
        <PasswordField
          label="Password"
          autoComplete="current-password"
          value={form.currentPassword}
          error={errors.currentPassword}
          onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
        />
        <TextField
          label="Code from the current app"
          autoComplete="one-time-code"
          maxLength={20}
          value={form.totpCode}
          error={errors.totpCode}
          onChange={(e) => setForm({ ...form, totpCode: e.target.value })}
        />
      </ConfirmDialog>
      <Dialog open={!!made} onClose={() => setMade(null)} title="Add this to your authenticator app">
        {made && (
          <>
            <p>Choose “enter a setup key” in the app and type this key:</p>
            <p className="break-all rounded-control bg-page p-3 font-mono">{made.secret}</p>
            <p>
              Recovery codes. Each works once if you lose your phone. Write them down now; they are not shown again.
            </p>
            <ul className="grid grid-cols-2 gap-1 rounded-control bg-page p-3 font-mono text-small">
              {made.recoveryCodes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <Button onClick={() => setMade(null)}>I have saved them</Button>
          </>
        )}
      </Dialog>
    </Card>
  );
}

/** "Chrome on macOS", from what the browser sent. */
const device = (agent: string): ReactNode => {
  const browser = /Edg\//.test(agent)
    ? "Edge"
    : /Chrome\//.test(agent)
      ? "Chrome"
      : /Firefox\//.test(agent)
        ? "Firefox"
        : /Safari\//.test(agent)
          ? "Safari"
          : "A browser";
  const system = /iPhone|iPad/.test(agent)
    ? "iOS"
    : /Android/.test(agent)
      ? "Android"
      : /Mac OS/.test(agent)
        ? "macOS"
        : /Windows/.test(agent)
          ? "Windows"
          : /Linux/.test(agent)
            ? "Linux"
            : "";
  return system ? `${browser} on ${system}` : browser;
};
function Sessions() {
  const sessions = useQuery({ queryKey: ["sessions"], queryFn: () => take(api.GET("/api/v1/admin/account/sessions")) });
  const end = useAction(
    (id: string) => take(api.DELETE("/api/v1/admin/account/sessions/{id}", { params: { path: { id } } })),
    { refresh: [["sessions"]], done: "Signed out there" },
  );
  return (
    <Card>
      <CardTitle>Where you are signed in</CardTitle>
      <Loaded query={sessions}>
        {({ items }) => (
          <ul className="divide-y divide-line">
            {items.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-4 py-3">
                <div>
                  <p className="font-semibold">{device(s.userAgent)}</p>
                  <p className="text-small text-muted">
                    {s.ip} · {s.current ? "this device" : `last used ${ago(s.lastUsedAt)}`}
                  </p>
                </div>
                {!s.current && (
                  <Button busy={end.isPending && end.variables === s.id} onClick={() => end.mutate(s.id)}>
                    Sign out there
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </Card>
  );
}
