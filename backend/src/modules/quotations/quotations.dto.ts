import {
  ArrayMaxSize,
  Equals,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsUUID,
  Min,
  ValidateIf,
} from 'class-validator';
import { MoneyDto } from '../../common/dto/common.dto.js';
import { Text } from '../../common/dto/validators.js';
import {
  IsQuotationContent,
  IsRichDoc,
  IsTemplateSections,
  QuotationContentDto,
  RichDocDto,
  TemplateSectionDto,
} from '../../common/rich-text/rich-text.dto.js';

export class SummaryLineDto {
  label: string;
  value: string;
}

// ── the user ────────────────────────────────────────────────────────

export class UserQuotationDto {
  version: number;
  status: 'sent' | 'accepted' | 'changes_requested' | 'declined' | 'expired';
  header: RichDocDto;
  footer: RichDocDto;
  summary: SummaryLineDto[];
  content: QuotationContentDto;
  total: MoneyDto;
  terms: RichDocDto;
  validUntil: Date;
  sentAt: Date;
}

export class AcceptQuotationDto {
  @IsInt()
  @Min(1)
  version: number;
  @Equals(true, { message: 'Please accept the terms and conditions' })
  @IsBoolean()
  termsAccepted: boolean;
}
export class RequestChangesDto {
  @IsInt()
  @Min(1)
  version: number;
  @Text(2000)
  note: string;
}
export class DeclineQuotationDto {
  @IsInt()
  @Min(1)
  version: number;
  @IsOptional()
  @Text(500, 0)
  reason?: string;
}

// ── the vendor ──────────────────────────────────────────────────────

export class VendorQuotationDto {
  version: number;
  status: 'draft' | 'submitted';
  summary: SummaryLineDto[];
  content: QuotationContentDto;
  total: MoneyDto;
  notesToAdmin: string;
  attachmentFileIds: string[];
  submittedAt: Date | null;
}
export class UpdateVendorQuotationDto {
  @IsQuotationContent()
  content: QuotationContentDto;
  @IsIn(['INR'], { message: 'Quotations are in INR' })
  currency: 'INR';
  @Text(2000, 0)
  notesToAdmin: string;
  @IsArray()
  @ArrayMaxSize(10)
  @IsUUID(undefined, { each: true })
  attachmentFileIds: string[];
}

// ── the admin ───────────────────────────────────────────────────────

export class AdminVendorQuotationDto extends VendorQuotationDto {
  id: string;
  vendorId: string;
  companyName: string;
}
export class AdminVendorQuotationListDto {
  items: AdminVendorQuotationDto[];
}
export class CreateFinalQuotationDto {
  @IsOptional()
  @IsUUID()
  sourceVendorQuotationId?: string;
}
export class AdminFinalQuotationDto {
  version: number;
  status: 'draft' | 'sent' | 'accepted' | 'changes_requested' | 'declined' | 'expired' | 'superseded';
  header: RichDocDto;
  footer: RichDocDto;
  summary: SummaryLineDto[];
  content: QuotationContentDto;
  total: MoneyDto;
  terms: RichDocDto;
  validUntil: Date | null;
  sourceVendorName: string | null;
  sourceVendorTotal: MoneyDto | null;
  userNote: string | null;
  sentAt: Date | null;
}
export class UpdateFinalQuotationDto {
  @IsQuotationContent()
  content: QuotationContentDto;
  @IsRichDoc()
  terms: RichDocDto;
  /** Null means "use the standard validity from Settings when it is sent". */
  @ValidateIf((o: UpdateFinalQuotationDto) => o.validUntil !== null)
  @IsISO8601({ strict: true })
  validUntil: string | null;
}
export class SendFinalQuotationDto {
  /** Set after the admin has been shown which vendor details were found and chose to send anyway. */
  @IsOptional()
  @IsBoolean()
  confirmVendorIdentifiers?: boolean;
}

export class QuotationTemplateDto {
  logoFileId: string | null;
  header: RichDocDto;
  footer: RichDocDto;
  sections: TemplateSectionDto[];
  defaultTerms: RichDocDto;
}
export class UpdateQuotationTemplateDto {
  @ValidateIf((o: UpdateQuotationTemplateDto) => o.logoFileId !== null)
  @IsUUID()
  logoFileId: string | null;
  @IsRichDoc()
  header: RichDocDto;
  @IsRichDoc()
  footer: RichDocDto;
  @IsTemplateSections()
  sections: TemplateSectionDto[];
  @IsRichDoc()
  defaultTerms: RichDocDto;
}
