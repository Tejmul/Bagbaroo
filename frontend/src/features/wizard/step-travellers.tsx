"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, CircleCheck, Circle } from "lucide-react";
import { useState } from "react";
import { Controller, useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { ChoiceTiles } from "@/components/ui/choice-tile";
import { FieldError, TextField } from "@/components/ui/field";
import { Stepper } from "@/components/ui/stepper";
import { isMobile, PhoneField } from "@/features/auth/phone-field";
import { useMe } from "@/features/trips/data";
import { api, take } from "@/lib/api/client";
import { asApiError } from "@/lib/api/error";
import { cn } from "@/lib/cn";
import { isPersonName } from "@/lib/names";
import { note, patchTrip, useSaveStep, type Draft } from "./data";
import { StepFrame } from "./frame";
import { knownChildAges } from "./steps-people";

const name = z
  .string()
  .trim()
  .min(2, "Enter the full name")
  .max(80)
  .refine(isPersonName, "Use letters only, as on their ID");
const gender = z.enum(["male", "female", "other"], "Choose one");
const person = z.discriminatedUnion("child", [
  z.object({ child: z.literal(true), fullName: name, gender, age: z.number().int().min(0).max(11), phone: z.string() }),
  z.object({
    child: z.literal(false),
    fullName: name,
    gender,
    age: z
      .number("Enter an age")
      .int("Enter an age in whole years")
      .min(12, "Someone under 12 counts as a child. Change that in the step before.")
      .max(120, "Check the age"),
    phone: z.string().refine(isMobile, "Enter a full mobile number"),
  }),
]);
const schema = z.object({ people: z.array(person) });
type Form = z.input<typeof schema>;
/** What is on the page before everything has been filled in. */
type Open = {
  people: {
    child: boolean;
    fullName: string;
    gender: "male" | "female" | "other" | null;
    age: number | null;
    phone: string;
  }[];
};

function start(trip: Draft): Open {
  const adults = trip.travellers.filter((t) => t.age >= 12);
  const kids = trip.travellers.filter((t) => t.age < 12);
  const ages = knownChildAges(trip);
  return {
    people: [
      ...Array.from({ length: trip.adults }, (_, i) => ({
        child: false,
        fullName: adults[i]?.fullName ?? "",
        gender: adults[i]?.gender ?? null,
        age: adults[i]?.age ?? null,
        phone: adults[i]?.phone ?? "",
      })),
      ...ages.map((age, i) => ({
        child: true,
        fullName: kids[i]?.fullName ?? "",
        gender: kids[i]?.gender ?? null,
        age,
        phone: "",
      })),
    ],
  };
}

/** One card per traveller, made from the numbers in the step before. Children have no phone field. */
export function StepTravellers({ trip }: { trip: Draft }) {
  const form = useForm<Open, unknown, Form>({
    resolver: zodResolver(schema) as never,
    mode: "onBlur",
    defaultValues: start(trip),
  });
  const people = useWatch({ control: form.control, name: "people" });
  const done = people.map((p) => person.safeParse(p).success);
  const [open, setOpen] = useState(() => Math.max(0, done.indexOf(false)));
  const save = useSaveStep(9);

  const go = form.handleSubmit(
    ({ people: all }) => {
      const ages = all.filter((p) => p.child).map((p) => p.age);
      note(trip.id, { childAges: ages });
      const infants = ages.filter((a) => a < 2).length;
      return save.run(async () => {
        try {
          await take(
            api.PUT("/api/v1/me/trip-requests/{id}/travellers", {
              params: { path: { id: trip.id } },
              body: {
                travellers: all.map((p) => ({
                  fullName: p.fullName.trim(),
                  gender: p.gender,
                  age: p.age,
                  ...(!p.child && { phone: p.phone }),
                })),
              },
            }),
          );
        } catch (e) {
          for (const [field, message] of Object.entries(asApiError(e).fields)) {
            const [, index, part] = field.split(".");
            form.setError(`people.${Number(index)}.${part as "fullName"}`, { message });
            setOpen(Number(index));
          }
          throw e;
        }
        // An age changed here can turn a child into an infant, or back.
        return patchTrip(trip.id, { children: ages.length - infants, infants, wizardStep: 10 });
      });
    },
    (errors) => setOpen((errors.people as unknown[] | undefined)?.findIndex(Boolean) ?? 0),
  );
  const left = done.filter((d) => !d).length;
  return (
    <StepFrame
      step={9}
      tripId={trip.id}
      title="Who is travelling?"
      hint="Names as on their ID. We keep names and numbers to ourselves; trip partners never see them."
      busy={save.busy}
      missing={left ? `${left === 1 ? "One traveller is" : `${left} travellers are`} not complete yet.` : ""}
      onContinue={() => void go()}
    >
      <ol className="grid gap-3">
        {people.map((p, i) => (
          <li key={i} className="overflow-hidden rounded-card border border-line bg-surface">
            <h2>
              <button
                type="button"
                aria-expanded={open === i}
                onClick={() => setOpen(open === i ? -1 : i)}
                className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-page"
              >
                {done[i] ? (
                  <CircleCheck className="size-6 shrink-0 text-success" strokeWidth={1.75} aria-hidden />
                ) : (
                  <Circle className="size-6 shrink-0 text-muted" strokeWidth={1.75} aria-hidden />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{p.fullName.trim() || `Traveller ${i + 1}`}</span>
                  <span className="block text-small text-muted">
                    {p.child
                      ? `Child, ${p.age} ${p.age === 1 ? "year" : "years"}`
                      : i === 0
                        ? "Adult, main traveller"
                        : "Adult"}{" "}
                    · {done[i] ? "Done" : "Not done"}
                  </span>
                </span>
                <ChevronDown
                  className={cn("size-5 shrink-0 text-brand transition-transform", open === i && "rotate-180")}
                  aria-hidden
                />
              </button>
            </h2>
            {open === i && (
              <div className="grid gap-5 border-t border-line p-4">
                <Person form={form} i={i} child={p.child} />
                {i < people.length - 1 && (
                  <Button
                    onClick={async () => {
                      if (await form.trigger(`people.${i}`, { shouldFocus: true })) setOpen(i + 1);
                    }}
                  >
                    Next traveller
                  </Button>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
    </StepFrame>
  );
}

function Person({ form, i, child }: { form: UseFormReturn<Open, unknown, Form>; i: number; child: boolean }) {
  const me = useMe();
  // The phone field keeps its own text, so it starts again when a number is filled in for the person.
  const [filled, setFilled] = useState(0);
  const errors = form.formState.errors.people?.[i];
  const at = <K extends keyof Open["people"][number]>(key: K) => `people.${i}.${key}` as const;
  return (
    <>
      <TextField
        label="Full name"
        maxLength={80}
        autoComplete="off"
        error={errors?.fullName?.message}
        {...form.register(at("fullName"))}
      />
      {child ? (
        <Controller
          control={form.control}
          name={at("age")}
          render={({ field }) => (
            <Stepper
              label="Age"
              hint={(field.value ?? 0) < 2 ? "Travels free as an infant" : undefined}
              value={field.value ?? 0}
              max={11}
              onChange={field.onChange}
              noun="years"
            />
          )}
        />
      ) : (
        <TextField
          label="Age"
          type="number"
          inputMode="numeric"
          min={12}
          max={120}
          className="max-w-32"
          error={errors?.age?.message}
          {...form.register(at("age"), {
            setValueAs: (v: string | number | null) => (v === "" || v === null ? null : Number(v)),
          })}
        />
      )}
      <div className="grid gap-1.5">
        <Controller
          control={form.control}
          name={at("gender")}
          render={({ field }) => (
            <ChoiceTiles
              legend="Gender"
              showLegend
              dense
              className="grid-cols-3"
              value={field.value}
              onChange={field.onChange}
              choices={[
                { value: "male", title: "Male" },
                { value: "female", title: "Female" },
                { value: "other", title: "Other" },
              ]}
            />
          )}
        />
        <FieldError>{errors?.gender?.message}</FieldError>
      </div>
      {!child && (
        <Controller
          control={form.control}
          name={at("phone")}
          render={({ field }) => (
            <div className="grid justify-items-start gap-1 [&>*:first-child]:w-full">
              <PhoneField
                key={filled}
                label="Phone number"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                error={errors?.phone?.message}
              />
              {i === 0 && !field.value && me.data && (
                <Button
                  kind="quiet"
                  onClick={() => {
                    form.setValue(at("phone"), me.data.phone, { shouldValidate: true });
                    setFilled(filled + 1);
                  }}
                >
                  Use my number
                </Button>
              )}
            </div>
          )}
        />
      )}
    </>
  );
}
