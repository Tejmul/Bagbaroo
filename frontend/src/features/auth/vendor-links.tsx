"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Button, ButtonLink, Why } from "@/components/ui/button";
import { FieldError, TextField } from "@/components/ui/field";
import { ErrorState, Loading } from "@/components/ui/states";
import { toast } from "@/components/ui/toast";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import { signedIn } from "@/lib/auth/session";
import { useAddressToken } from "@/lib/token-from-address";
import { showFieldErrors } from "@/lib/use-form-errors";
import { BotCheck, FIRST_BOT_TOKEN } from "./bot-check";
import { AuthFrame } from "./frame";
import { PasswordField } from "./password-field";
import { isPhone, PhoneField } from "./phone-field";

const newPassword = z.string().min(10, "Use at least 10 characters").max(200);
const company = z.object({
  companyName: z.string().trim().min(1, "Enter your company's name").max(120),
  contactPerson: z.string().trim().min(1, "Enter your name").max(120),
  contactPhone: z.string().refine(isPhone, "Enter a full phone number"),
  password: newPassword,
});
type Company = z.infer<typeof company>;

/** V1 */
export function AcceptInvitation() {
  const token = useAddressToken();
  const check = useQuery({
    queryKey: ["invitation", token],
    enabled: !!token,
    retry: false,
    staleTime: Infinity,
    queryFn: () => take(api.POST("/api/v1/auth/vendor/invitation/check", { body: { token: token! } })),
  });
  if (token === "" || check.error)
    return (
      <AuthFrame title="This invitation does not work">
        {check.error ? (
          <ErrorState error={check.error} />
        ) : (
          <p>Open the link from your invitation email again. If it is older than 72 hours, ask us for a new one.</p>
        )}
        <ButtonLink href="/sign-in?as=partner">Go to sign in</ButtonLink>
      </AuthFrame>
    );
  if (!token || !check.data)
    return (
      <AuthFrame title="Create your partner account">
        <Loading />
      </AuthFrame>
    );
  return (
    <AuthFrame title="Create your partner account" note={`You sign in with ${check.data.email}.`}>
      <InvitationForm token={token} />
    </AuthFrame>
  );
}

function InvitationForm({ token }: { token: string }) {
  const router = useRouter();
  const form = useForm<Company>({
    resolver: zodResolver(company),
    mode: "onBlur",
    defaultValues: { companyName: "", contactPerson: "", contactPhone: "", password: "" },
  });
  const { errors } = form.formState;
  const accept = useAction(
    (body: Company) => take(api.POST("/api/v1/auth/vendor/invitation/accept", { body: { ...body, token } })),
    {
      onDone: (s) => {
        signedIn(s);
        router.replace("/vendor/requests");
      },
      onError: (e) => showFieldErrors(form, e),
    },
  );
  return (
    <form noValidate className="grid gap-5" onSubmit={form.handleSubmit((v) => accept.mutate(v))}>
      <TextField
        label="Company name"
        autoComplete="organization"
        error={errors.companyName?.message}
        {...form.register("companyName")}
      />
      <TextField
        label="Contact person"
        autoComplete="name"
        error={errors.contactPerson?.message}
        {...form.register("contactPerson")}
      />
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
      <PasswordField
        label="Choose a password"
        hint="At least 10 characters"
        autoComplete="new-password"
        error={errors.password?.message}
        {...form.register("password")}
      />
      <Button type="submit" kind="primary" wide busy={accept.isPending}>
        Create account
      </Button>
    </form>
  );
}

/** V3: ask for a link, or set the new password when arriving from one. */
export function ResetPassword() {
  const token = useAddressToken();
  if (token === null) return <AuthFrame title="Reset your password">{<Loading />}</AuthFrame>;
  return token ? <SetPassword token={token} /> : <AskForLink />;
}

function AskForLink() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [bot, setBot] = useState(FIRST_BOT_TOKEN);
  const [round, setRound] = useState(0);
  const send = useAction(
    () => take(api.POST("/api/v1/auth/vendor/password/forgot", { body: { email: email.trim(), botToken: bot } })),
    {
      onError: (e) => {
        setRound(round + 1);
        setError(e.fields.email ?? e.message);
        return true;
      },
    },
  );
  if (send.isSuccess)
    return (
      <AuthFrame
        title="Check your email"
        note={`If ${email.trim()} has a partner account, a link is on its way. It works for 30 minutes.`}
      >
        <ButtonLink kind="primary" href="/sign-in?as=partner">
          Back to sign in
        </ButtonLink>
      </AuthFrame>
    );
  return (
    <AuthFrame title="Reset your password" note="We will email you a link to set a new one.">
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!z.email().safeParse(email.trim()).success) setError("Enter a valid email address.");
          else send.mutate();
        }}
      >
        <TextField
          label="Email"
          type="email"
          autoComplete="username"
          autoFocus
          value={email}
          error={error}
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
          }}
        />
        <BotCheck onToken={setBot} round={round} />
        <Why show={!bot}>Checking that you are a person. This takes a moment.</Why>
        <Button type="submit" kind="primary" wide busy={send.isPending} disabled={!bot}>
          Send link
        </Button>
      </form>
    </AuthFrame>
  );
}

function SetPassword({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const save = useAction(() => take(api.POST("/api/v1/auth/vendor/password/reset", { body: { token, password } })), {
    onDone: () => {
      toast("Password saved. Sign in with it now.");
      router.replace("/sign-in?as=partner");
    },
    onError: (e) => {
      setError(e.fields.password ?? e.message);
      return true;
    },
  });
  return (
    <AuthFrame title="Set a new password" note="You will be signed out everywhere else.">
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (password.length < 10) setError("Use at least 10 characters.");
          else save.mutate();
        }}
      >
        <PasswordField
          label="New password"
          hint="At least 10 characters"
          autoComplete="new-password"
          autoFocus
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            setError("");
          }}
        />
        <FieldError>{error}</FieldError>
        <Button type="submit" kind="primary" wide busy={save.isPending}>
          Save password
        </Button>
      </form>
    </AuthFrame>
  );
}
