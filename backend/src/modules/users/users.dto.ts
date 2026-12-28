import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PersonName } from '../../common/dto/validators.js';
import { PageQuery } from '../../common/pagination/pagination.dto.js';

export class MeDto {
  id: string;
  displayName: string;
  phone: string;
}

export class UpdateMeDto {
  @PersonName()
  displayName: string;
}

export class SearchQuery extends PageQuery {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  q?: string;
}

export class AdminUserRowDto {
  id: string;
  displayName: string;
  phone: string;
  status: 'active' | 'blocked';
  trips: number;
  joinedAt: Date;
}

export class AdminUserListDto {
  items: AdminUserRowDto[];
  nextCursor: string | null;
}

export class AdminUserTripDto {
  id: string;
  reference: string;
  destination: string;
  departAt: Date | null;
  status: string;
}

export class AdminUserDto extends AdminUserRowDto {
  requests: AdminUserTripDto[];
}
