import { IsBoolean, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { IsRichDoc, RichDocDto } from '../../common/rich-text/rich-text.dto.js';

export class SettingsDto {
  quoteDeadlineHours: number;
  quotationValidityHours: number;
  minimumNoticeHours: number;
  holdRequestsForApproval: boolean;
}

export class UpdateSettingsDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(720)
  quoteDeadlineHours?: number;
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(720)
  quotationValidityHours?: number;
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(8760)
  minimumNoticeHours?: number;
  @IsOptional()
  @IsBoolean()
  holdRequestsForApproval?: boolean;
}

export const POLICY_KINDS = ['terms', 'privacy', 'cancellation'] as const;
export type PolicyKind = (typeof POLICY_KINDS)[number];

export class PolicyParam {
  @IsIn(POLICY_KINDS)
  kind: 'terms' | 'privacy' | 'cancellation';
}

export class PolicyDto {
  kind: 'terms' | 'privacy' | 'cancellation';
  doc: RichDocDto;
  updatedAt: Date | null;
}

export class UpdatePolicyDto {
  @IsRichDoc()
  doc: RichDocDto;
}
