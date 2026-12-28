"use client";

import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from "libphonenumber-js/mobile";
import { useId, useState, useSyncExternalStore } from "react";
import { FieldError, inputStyle } from "@/components/ui/field";
import { cn } from "@/lib/cn";

const names = new Intl.DisplayNames(["en"], { type: "region" });
const COUNTRIES = getCountries()
  .map((code) => ({ code, name: names.of(code) ?? code, dial: getCountryCallingCode(code) }))
  .sort((a, b) => a.name.localeCompare(b.name));

/** The server and the browser do not spell every country the same way, so the full list appears in the browser only. */
const useInBrowser = () =>
  useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );

/** Travellers: a mobile, because their code and news come by SMS. */
export const isMobile = (value: string) => parsePhoneNumberFromString(value)?.isValid() ?? false;
/** Trip partners may give a landline. This checks the length; the server knows every number range. */
export const isPhone = (value: string) => parsePhoneNumberFromString(value)?.isPossible() ?? false;

/** Country code and number. Gives back one international number, such as +919811100001. */
export function PhoneField({
  label,
  hint,
  value,
  onChange,
  onBlur,
  error,
  autoFocus,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: string;
  autoFocus?: boolean;
}) {
  const id = useId();
  const inBrowser = useInBrowser();
  const [country, setCountry] = useState<CountryCode>(() => parsePhoneNumberFromString(value)?.country ?? "IN");
  const [national, setNational] = useState(() => parsePhoneNumberFromString(value)?.nationalNumber ?? "");
  const put = (code: CountryCode, text: string) => {
    const pasted = text.trim().startsWith("+") ? parsePhoneNumberFromString(text) : null;
    const nextCountry = pasted?.country ?? code;
    const digits = pasted ? pasted.nationalNumber : text.replace(/[^\d ]/g, "").slice(0, 18);
    setCountry(nextCountry);
    setNational(digits);
    const bare = digits.replace(/ /g, "");
    onChange(
      bare
        ? (parsePhoneNumberFromString(bare, nextCountry)?.number ?? `+${getCountryCallingCode(nextCountry)}${bare}`)
        : "",
    );
  };
  return (
    <div role="group" aria-labelledby={id} className="grid gap-1.5">
      <label id={id} htmlFor={`${id}-number`} className="font-semibold">
        {label}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-small text-muted">
          {hint}
        </p>
      )}
      <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2">
        <select
          aria-label="Country code"
          value={country}
          onChange={(e) => put(e.target.value as CountryCode, national)}
          className={cn(inputStyle, "px-2")}
        >
          {COUNTRIES.filter((c) => inBrowser || c.code === country).map((c) => (
            <option key={c.code} value={c.code}>
              +{c.dial} {c.name}
            </option>
          ))}
        </select>
        <input
          id={`${id}-number`}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          autoFocus={autoFocus}
          value={national}
          onChange={(e) => put(country, e.target.value)}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
          aria-describedby={cn(hint && `${id}-hint`, error && `${id}-error`) || undefined}
          className={cn(inputStyle, "tabular")}
        />
      </div>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}
