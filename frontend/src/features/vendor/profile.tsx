"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { PageHeader } from "@/components/layout/shell";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { TextField } from "@/components/ui/field";
import { Loaded } from "@/components/ui/states";
import { PasswordField } from "@/features/auth/password-field";
import { isPhone, PhoneField } from "@/features/auth/phone-field";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import type { Dto } from "@/lib/api/types";
import { signOut } from "@/lib/auth/session";
import { showFieldErrors } from "@/lib/use-form-errors";
import { useCompany } from "./data";

const company = z.object({
  companyName: z.string().trim().min(1, "Enter your company's name").max(120),
  contactPerson: z.string().trim().min(1, "Enter a name").max(120),
  contactPhone: z.string().refine(isPhone, "Enter a full phone number"),
});
const password = z.object({
  currentPassword: z.string().min(1, "Enter your password"),
  newPassword: z.string().min(10, "Use at least 10 characters").max(200),
});

/** V12 */
export function CompanyProfile() {
  const router = useRouter();
  const leave = useAction(signOut, { onDone: () => router.replace("/sign-in?as=partner") });
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Company profile">
        <ButtonLink kind="quiet" href="/vendor/packages">
          See packages and offers
        </ButtonLink>
      </PageHeader>
      <div className="grid gap-5">
        <Loaded query={useCompany()}>{(c) => <Company c={c} />}</Loaded>
        <Password />
        <Button className="justify-self-start" busy={leave.isPending} onClick={() => leave.mutate()}>
          Sign out
        </Button>
      </div>
    </div>
  );
}

function Company({ c }: { c: Dto<"VendorProfileDto"> }) {
  const form = useForm<z.infer<typeof company>>({
    resolver: zodResolver(company),
    mode: "onBlur",
    defaultValues: { companyName: c.companyName, contactPerson: c.contactPerson, contactPhone: c.contactPhone },
  });
  const { errors, isDirty } = form.formState;
  const save = useAction((body: z.infer<typeof company>) => take(api.PATCH("/api/v1/vendor/profile", { body })), {
    refresh: [["company"]],
    done: "Saved",
    onDone: (saved) =>
      form.reset({
        companyName: saved.companyName,
        contactPerson: saved.contactPerson,
        contactPhone: saved.contactPhone,
      }),
    onError: (e) => showFieldErrors(form, e),
  });
  return (
    <>
      <Card>
        <form noValidate className="grid gap-5" onSubmit={form.handleSubmit((v) => save.mutate(v))}>
          <TextField label="Company name" error={errors.companyName?.message} {...form.register("companyName")} />
          <TextField label="Contact person" error={errors.contactPerson?.message} {...form.register("contactPerson")} />
          <Controller
            control={form.control}
            name="contactPhone"
            render={({ field }) => (
              <PhoneField
                label="Phone number"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={errors.contactPhone?.message}
              />
            )}
          />
          <div>
            <p className="font-semibold">Email</p>
            <p>{c.email}</p>
            <p className="text-small text-muted">You sign in with this address.</p>
          </div>
          <Button
            type="submit"
            kind="primary"
            className="justify-self-start max-md:w-full"
            busy={save.isPending}
            disabled={!isDirty}
          >
            Save changes
          </Button>
        </form>
      </Card>
      <Card>
        <CardTitle>Destinations you serve</CardTitle>
        {c.destinations.length ? (
          <ul className="flex flex-wrap gap-2">
            {c.destinations.map((d) => (
              <li key={d.id} className="rounded-pill bg-brand-tint px-3 py-1 text-small font-semibold text-brand">
                {d.name}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">None yet.</p>
        )}
        <p className="mt-3 text-small text-muted">
          We send you requests for these places. To change the list, ask the admin.
        </p>
      </Card>
    </>
  );
}

function Password() {
  const form = useForm<z.infer<typeof password>>({
    resolver: zodResolver(password),
    mode: "onBlur",
    defaultValues: { currentPassword: "", newPassword: "" },
  });
  const { errors } = form.formState;
  const save = useAction(
    (body: z.infer<typeof password>) => take(api.POST("/api/v1/vendor/profile/password", { body })),
    {
      done: "Password changed. Other devices were signed out.",
      onDone: () => form.reset(),
      onError: (e) => showFieldErrors(form, e),
    },
  );
  return (
    <Card>
      <CardTitle>Password</CardTitle>
      <form noValidate className="grid gap-5" onSubmit={form.handleSubmit((v) => save.mutate(v))}>
        <PasswordField
          label="Current password"
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          {...form.register("currentPassword")}
        />
        <PasswordField
          label="New password"
          hint="At least 10 characters"
          autoComplete="new-password"
          error={errors.newPassword?.message}
          {...form.register("newPassword")}
        />
        <Button type="submit" className="justify-self-start max-md:w-full" busy={save.isPending}>
          Change password
        </Button>
      </form>
    </Card>
  );
}
