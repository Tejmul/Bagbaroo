"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Why } from "@/components/ui/button";
import { FieldError, TextField } from "@/components/ui/field";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import { afterSignIn } from "@/lib/auth/redirects";
import { renameProfile, signedIn, useSession } from "@/lib/auth/session";
import { cn } from "@/lib/cn";
import { phone as readable } from "@/lib/format";
import { isPersonName } from "@/lib/names";
import { BotCheck, FIRST_BOT_TOKEN } from "./bot-check";
import { AuthFrame } from "./frame";
import { isMobile, PhoneField } from "./phone-field";
import { Who } from "./sign-in";

/** U1 to U3: phone number, code, and on the first visit a name. */
export function UserSignIn() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const { profile } = useSession();
  const [step, setStep] = useState<"phone" | "code" | "name">("phone");
  const [phone, setPhone] = useState("");
  const role = profile?.role;
  useEffect(() => {
    if (role && step !== "name") router.replace(afterSignIn(role, next));
  }, [role, step, next, router]);

  if (step === "name") return <NameStep onDone={() => router.replace(afterSignIn("user", next))} />;
  if (step === "code") return <CodeStep phone={phone} onBack={() => setStep("phone")} onNew={() => setStep("name")} />;
  return (
    <PhoneStep
      initial={phone}
      onSent={(p) => {
        setPhone(p);
        setStep("code");
      }}
    />
  );
}

const NOT_A_MOBILE = "Check the number: it has to be a mobile that can receive an SMS.";
const sendCode = (body: { phone: string; botToken: string }) => take(api.POST("/api/v1/auth/user/otp/send", { body }));

function PhoneStep({ initial, onSent }: { initial: string; onSent: (phone: string) => void }) {
  const [phone, setPhone] = useState(initial);
  const [error, setError] = useState("");
  const [bot, setBot] = useState(FIRST_BOT_TOKEN);
  const [round, setRound] = useState(0);
  const send = useAction(sendCode, {
    onDone: () => onSent(phone),
    onError: (e) => {
      setRound(round + 1);
      setError(e.fields.phone ?? e.message);
      return true;
    },
  });
  return (
    <AuthFrame
      top={<Who />}
      title="Sign in with your phone"
      note="We will send you a code by SMS. New here? This makes your account too."
    >
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!isMobile(phone)) setError(NOT_A_MOBILE);
          else send.mutate({ phone, botToken: bot });
        }}
      >
        <PhoneField
          label="Phone number"
          value={phone}
          autoFocus
          error={error}
          onChange={(v) => {
            setPhone(v);
            setError("");
          }}
          onBlur={() => phone && !isMobile(phone) && setError(NOT_A_MOBILE)}
        />
        <BotCheck onToken={setBot} round={round} />
        <Why show={!bot}>Checking that you are a person. This takes a moment.</Why>
        <Button type="submit" kind="primary" wide busy={send.isPending} disabled={!bot}>
          Send code
        </Button>
      </form>
    </AuthFrame>
  );
}

const WAIT = 30;
function CodeStep({ phone, onBack, onNew }: { phone: string; onBack: () => void; onNew: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [left, setLeft] = useState(WAIT);
  const [bot, setBot] = useState(FIRST_BOT_TOKEN);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!left) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  const verify = useAction(
    (value: string) => take(api.POST("/api/v1/auth/user/otp/verify", { body: { phone, code: value } })),
    {
      onDone: (s) => {
        if (s.isNew) onNew();
        signedIn(s);
      },
      onError: (e) => {
        setCode("");
        setError(e.message);
        return true;
      },
    },
  );
  const again = useAction(sendCode, {
    done: "We sent a new code",
    onDone: () => {
      setLeft(WAIT);
      setRound(round + 1);
      setError("");
    },
  });
  return (
    <AuthFrame title="Enter the code" note={`We sent 6 digits to ${readable(phone)}.`}>
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (code.length === 6) verify.mutate(code);
          else setError("Enter all 6 digits.");
        }}
      >
        <div className="grid gap-1.5">
          <label htmlFor="code" className="font-semibold">
            Code from the SMS
          </label>
          <div className="focus-within-ring relative rounded-control">
            <div aria-hidden className="grid grid-cols-6 gap-2">
              {Array.from({ length: 6 }, (_, i) => (
                <span
                  key={i}
                  className={cn(
                    "tabular grid h-14 place-items-center rounded-control border bg-surface text-h3 font-semibold",
                    error ? "border-danger" : i === code.length ? "border-brand ring-1 ring-brand" : "border-muted/60",
                  )}
                >
                  {code[i]}
                </span>
              ))}
            </div>
            {/* One real input over six boxes, so the phone can fill the code in from the SMS. */}
            <input
              id="code"
              autoFocus
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              aria-invalid={error ? true : undefined}
              aria-describedby="code-error"
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, ""));
                setError("");
              }}
              className="absolute inset-0 size-full cursor-text opacity-0"
            />
          </div>
          <FieldError id="code-error">{error}</FieldError>
        </div>
        <Button type="submit" kind="primary" wide busy={verify.isPending}>
          Verify
        </Button>
        {!left && <BotCheck onToken={setBot} round={round} />}
        <div className="flex flex-wrap justify-between gap-2">
          <Button kind="quiet" onClick={onBack}>
            Change number
          </Button>
          <Button
            kind="quiet"
            disabled={left > 0 || !bot}
            busy={again.isPending}
            onClick={() => again.mutate({ phone, botToken: bot })}
          >
            {left > 0 ? `Send again in ${left}s` : "Send again"}
          </Button>
        </div>
      </form>
    </AuthFrame>
  );
}

function NameStep({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const save = useAction(() => take(api.PATCH("/api/v1/me", { body: { displayName: name.trim() } })), {
    onDone: (me) => {
      renameProfile(me.displayName);
      onDone();
    },
    onError: (e) => {
      setError(e.fields.displayName ?? e.message);
      return true;
    },
  });
  return (
    <AuthFrame title="What should we call you?" note="Only we see your name. Trip partners never do.">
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
          label="Your name"
          autoFocus
          autoComplete="name"
          maxLength={80}
          value={name}
          error={error}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
        />
        <Button type="submit" kind="primary" wide busy={save.isPending}>
          Continue
        </Button>
      </form>
    </AuthFrame>
  );
}
