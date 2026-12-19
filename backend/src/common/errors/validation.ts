import { ValidationPipe, type ValidationError } from '@nestjs/common';
import { invalid } from './app-error.js';

function flatten(errors: ValidationError[], prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const e of errors) {
    const path = prefix ? `${prefix}.${e.property}` : e.property;
    const first = e.constraints && Object.entries(e.constraints)[0];
    if (first) out[path] = first[0] === 'whitelistValidation' ? 'This field is not allowed.' : sentence(first[1]);
    if (e.children?.length) Object.assign(out, flatten(e.children, path));
  }
  return out;
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1).replace(/\.?$/, '.');

/** SECURITY.md 2.6: only listed fields are accepted, anything extra is a 400. */
export const globalValidation = () =>
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    forbidUnknownValues: true,
    transform: true,
    validationError: { target: false, value: false },
    exceptionFactory: (errors) => invalid(flatten(errors)),
  });
