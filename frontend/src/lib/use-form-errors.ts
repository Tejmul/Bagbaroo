"use client";

import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import type { ApiError } from "./api/error";

/** Puts the backend's field errors under the matching inputs. True when every one found its place. */
export function showFieldErrors<T extends FieldValues>(form: UseFormReturn<T>, error: ApiError): boolean {
  const names = Object.keys(error.fields);
  const known = names.filter((n) => n.split(".")[0] in form.getValues());
  known.forEach((n, i) => form.setError(n as Path<T>, { message: error.fields[n] }, { shouldFocus: i === 0 }));
  return known.length > 0 && known.length === names.length;
}
