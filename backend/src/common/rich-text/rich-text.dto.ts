import { applyDecorators } from '@nestjs/common';
import { registerDecorator } from 'class-validator';
import type { ZodType } from 'zod';
import { contentSchema, templateSectionsSchema } from './content.js';
import { richDocSchema } from './rich-text.js';

/** Checks a field against a schema and replaces it with the cleaned result. */
const Matches = (schema: ZodType, label: string) => (target: object, propertyKey: string | symbol) =>
  registerDecorator({
    name: 'matchesSchema',
    target: target.constructor,
    propertyName: propertyKey as string,
    validator: {
      validate(value, args) {
        const result = schema.safeParse(value);
        if (result.success) (args!.object as Record<string, unknown>)[args!.property] = result.data;
        return result.success;
      },
      defaultMessage: (args) => {
        const issue = schema.safeParse(args?.value).error?.issues[0];
        return `${label} ${issue?.message ?? 'is not valid'}`;
      },
    },
  });

export const IsRichDoc = () => applyDecorators(Matches(richDocSchema, 'This text'));
export const IsQuotationContent = () => applyDecorators(Matches(contentSchema, 'This quotation'));
export const IsTemplateSections = () => applyDecorators(Matches(templateSectionsSchema, 'This template'));

/** The editor's document JSON. */
export class RichDocDto {
  type: 'doc';
  content?: Record<string, unknown>[];
}

export class CostRowDto {
  label: string;
  /** In paise. */
  amount: number;
}

export class QuotationSectionDto {
  key: string;
  title: string;
  kind: 'auto' | 'rich_text' | 'cost';
  doc?: RichDocDto;
  rows?: CostRowDto[];
}

export class QuotationContentDto {
  sections: QuotationSectionDto[];
}

export class TemplateSectionDto {
  key: string;
  title: string;
  kind: 'auto' | 'rich_text' | 'cost';
}
