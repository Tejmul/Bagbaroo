import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength, MinLength, registerDecorator } from 'class-validator';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { parsePhoneNumberFromString as parseMobile } from 'libphonenumber-js/mobile';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** A trimmed string with a length limit. Every text field in the app has one (SECURITY.md 5). */
export const Text = (max: number, min = 1) =>
  applyDecorators(
    Transform(trim),
    IsString({ message: 'Enter some text' }),
    MinLength(min, { message: min > 1 ? `Enter at least ${min} characters` : 'This is required' }),
    MaxLength(max, { message: `Use at most ${max} characters` }),
  );

/** A person's name: letters of any script, with the marks that names are written with. No digits or symbols. */
export const PersonName = () =>
  applyDecorators(Text(80, 2), Matches(/^\p{L}[\p{L}\p{M} .'’-]*$/u, { message: 'Use letters only, as on their ID' }));
/** A city, such as "St. John's" or "Washington, D.C.". */
export const CityName = () =>
  applyDecorators(Text(80, 2), Matches(/^\p{L}[\p{L}\p{M} .,'’()/-]*$/u, { message: 'Enter the name of a city' }));

function normalise(value: unknown, parse: typeof parsePhoneNumberFromString): string | null {
  if (typeof value !== 'string' || value.length > 24 || !value.trim().startsWith('+')) return null;
  const phone = parse(value);
  return phone?.isValid() ? phone.number : null;
}

const PhoneRule = (parse: typeof parsePhoneNumberFromString, message: string) =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) => normalise(value, parse) ?? value),
    (target: object, propertyKey: string | symbol) =>
      registerDecorator({
        name: 'phone',
        target: target.constructor,
        propertyName: propertyKey as string,
        validator: {
          validate: (v) => normalise(v, parse) !== null,
          defaultMessage: () => message,
        },
      }),
  );

/** An international number, stored as E.164. */
export const Phone = () => PhoneRule(parsePhoneNumberFromString, 'Enter a valid phone number with its country code');
/** The same, but only a mobile: travellers get their code and their news by SMS. */
export const MobilePhone = () => PhoneRule(parseMobile, 'Enter a valid mobile number with its country code');

export const LowercaseEmail = () =>
  Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value));
