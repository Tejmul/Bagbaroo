"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Button, ButtonLink, Why } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextArea, TextField } from "@/components/ui/field";
import { BotCheck, FIRST_BOT_TOKEN } from "@/features/auth/bot-check";
import { isPhone, PhoneField } from "@/features/auth/phone-field";
import { api, take } from "@/lib/api/client";
import { useAction } from "@/lib/api/hooks";
import { showFieldErrors } from "@/lib/use-form-errors";

const schema = z.object({
  companyName: z.string().trim().min(1, "Enter your company's name").max(120),
  contactPerson: z.string().trim().min(1, "Enter your name").max(120),
  email: z.email("Enter a valid email address").max(254),
  phone: z.string().refine(isPhone, "Enter a full phone number"),
  destinations: z.string().trim().min(1, "Write at least one destination").max(300),
  message: z.string().trim().max(2000),
});
type Form = z.infer<typeof schema>;

export function PartnerForm() {
  const form = useForm<Form>({
    resolver: zodResolver(schema),
    mode: "onBlur",
    defaultValues: { companyName: "", contactPerson: "", email: "", phone: "", destinations: "", message: "" },
  });
  const { errors } = form.formState;
  const [bot, setBot] = useState(FIRST_BOT_TOKEN);
  const [round, setRound] = useState(0);
  const send = useAction(
    (body: Form) => take(api.POST("/api/v1/public/partner-applications", { body: { ...body, botToken: bot } })),
    {
      onError: (e) => {
        setRound(round + 1);
        return showFieldErrors(form, e);
      },
    },
  );
  if (send.isSuccess)
    return (
      <Card className="grid justify-items-start gap-3">
        <h2 className="text-h3 font-semibold">Application sent</h2>
        <p>Thank you. We read every application and will write to you by email.</p>
        <ButtonLink kind="primary" href="/">
          Go to home
        </ButtonLink>
      </Card>
    );
  return (
    <form noValidate className="grid gap-5" onSubmit={form.handleSubmit((v) => send.mutate(v))}>
      <TextField
        label="Company name"
        autoComplete="organization"
        error={errors.companyName?.message}
        {...form.register("companyName")}
      />
      <TextField
        label="Your name"
        autoComplete="name"
        error={errors.contactPerson?.message}
        {...form.register("contactPerson")}
      />
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...form.register("email")}
      />
      <Controller
        control={form.control}
        name="phone"
        render={({ field }) => (
          <PhoneField
            label="Phone number"
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={errors.phone?.message}
          />
        )}
      />
      <TextField
        label="Where do you run trips?"
        hint="For example: Goa, Kerala, Bali"
        error={errors.destinations?.message}
        {...form.register("destinations")}
      />
      <TextArea
        label="Anything else? (optional)"
        maxLength={2000}
        error={errors.message?.message}
        {...form.register("message")}
      />
      <BotCheck onToken={setBot} round={round} />
      <Why show={!bot}>Checking that you are a person. This takes a moment.</Why>
      <Button type="submit" kind="primary" wide busy={send.isPending} disabled={!bot}>
        Send application
      </Button>
    </form>
  );
}
