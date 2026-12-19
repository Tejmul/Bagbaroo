import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength, registerDecorator } from 'class-validator';
import { parsePhoneNumberFromString } from 'libphonenumber-js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** A trimmed string with a length limit. Every text field in the app has one (SECURITY.md 5). */
export const Text = (max: number, min = 1) =>
  applyDecorators(
    Transform(trim),
    IsString({ message: 'Enter some text' }),
    MinLength(min, { message: min > 1 ? `Enter at least ${min} characters` : 'This is required' }),
    MaxLength(max, { message: `Use at most ${max} characters` }),
  );

export function normalisePhone(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 24 || !value.trim().startsWith('+')) return null;
  const phone = parsePhoneNumberFromString(value);
  return phone?.isValid() ? phone.number : null;
}

/** An international number, stored as E.164. */
export const Phone = () =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) => normalisePhone(value) ?? value),
    (target: object, propertyKey: string | symbol) =>
      registerDecorator({
        name: 'phone',
        target: target.constructor,
        propertyName: propertyKey as string,
        validator: {
          validate: (v) => normalisePhone(v) !== null,
          defaultMessage: () => 'Enter a valid phone number with its country code',
        },
      }),
  );

export const LowercaseEmail = () =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value));
