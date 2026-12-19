"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { FieldError, TextField } from "@/components/ui/field";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import { afterSignIn } from "@/lib/auth/redirects";
import { signedIn, useSession } from "@/lib/auth/session";
import { AuthFrame } from "./frame";
import { PasswordField } from "./password-field";
import { Who } from "./sign-in";

const schema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});
type Form = z.infer<typeof schema>;

/** Whoever is signed in goes to their own area: a partner to their requests, the admin to the admin pages. */
function useGoOn() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const mine = useSession().profile?.role;
  useEffect(() => {
    if (mine) router.replace(afterSignIn(mine, next));
  }, [mine, next, router]);
}

function EmailForm({ busy, error, onSubmit }: { busy: boolean; error: string; onSubmit: (f: Form) => void }) {
  const form = useForm<Form>({
    resolver: zodResolver(schema),
    mode: "onBlur",
    defaultValues: { email: "", password: "" },
  });
  const { errors } = form.formState;
  return (
    <form noValidate className="grid gap-5" onSubmit={form.handleSubmit(onSubmit)}>
      <TextField
        label="Email"
        type="email"
        autoComplete="username"
        autoFocus
        error={errors.email?.message}
        {...form.register("email")}
      />
      <PasswordField
        label="Password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...form.register("password")}
      />
      <FieldError>{error}</FieldError>
      <Button type="submit" kind="primary" wide busy={busy}>
        Sign in
      </Button>
    </form>
  );
}

/**
 * V2 and A1 are one form. The backend's answer says what comes next: a partner is signed in,
 * and the one account that is the admin is asked for the code from the authenticator app.
 */
export function EmailSignIn() {
  const [error, setError] = useState("");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  useGoOn();
  const show = (e: { message: string }) => {
    setError(e.message);
    return true;
  };
  const login = useAction((body: Form) => take(api.POST("/api/v1/auth/login", { body })), {
    onDone: (answer) => {
      setError("");
      if (answer.session) signedIn(answer.session);
      else setChallengeId(answer.challengeId);
    },
    onError: show,
  });
  const verify = useAction(
    () => take(api.POST("/api/v1/auth/login/code", { body: { challengeId: challengeId!, code: code.trim() } })),
    { onDone: signedIn, onError: show },
  );
  if (!challengeId)
    return (
      <AuthFrame top={<Who />} title="Partner sign in" note="For companies that run trips with us.">
        <EmailForm busy={login.isPending} error={error} onSubmit={(f) => login.mutate(f)} />
        <div className="flex flex-wrap justify-between gap-x-4">
          {[
            ["/vendor/reset-password", "Forgot your password?"],
            ["/partners/apply", "Become a partner"],
          ].map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className="inline-flex min-h-11 items-center font-semibold text-brand underline-offset-4 hover:underline"
            >
              {label}
            </Link>
          ))}
        </div>
      </AuthFrame>
    );
  return (
    <AuthFrame
      title="Enter your authenticator code"
      note="Open your authenticator app. If you have lost it, use one of your recovery codes."
    >
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.trim().length < 6) setError("Enter the 6 digits from the app.");
          else verify.mutate();
        }}
      >
        <TextField
          label="Code"
          autoFocus
          autoComplete="one-time-code"
          maxLength={20}
          value={code}
          error={error}
          onChange={(e) => {
            setCode(e.target.value);
            setError("");
          }}
        />
        <Button type="submit" kind="primary" wide busy={verify.isPending}>
          Sign in
        </Button>
        <Button
          kind="quiet"
          onClick={() => {
            setChallengeId(null);
            setCode("");
            setError("");
          }}
        >
          Start again
        </Button>
      </form>
    </AuthFrame>
  );
}
