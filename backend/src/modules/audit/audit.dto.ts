import { IsISO8601, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PageQuery } from '../../common/pagination/pagination.dto.js';

export class AuditQuery extends PageQuery {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  entity?: string;
  @IsOptional()
  @IsUUID()
  actorId?: string;
  @IsOptional()
  @IsISO8601()
  from?: string;
  @IsOptional()
  @IsISO8601()
  to?: string;
}

export class AuditEntryDto {
  id: string;
  at: Date;
  actorRole: string;
  actorName: string;
  action: string;
  entity: string;
  entityId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ip: string;
}

export class AuditListDto {
  items: AuditEntryDto[];
  nextCursor: string | null;
}
