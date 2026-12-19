import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Text } from '../../common/dto/validators.js';

const SCOPES = ['domestic', 'international'] as const;
const DATE = /^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export class ScopeQuery {
  @IsOptional()
  @IsIn(SCOPES)
  scope?: 'domestic' | 'international';
}

export class MonthQuery {
  @Matches(/^20\d{2}-(0[1-9]|1[0-2])$/, { message: 'Use a month like 2027-02' })
  month: string;
}

export class PublicDestinationDto {
  id: string;
  slug: string;
  name: string;
  country: string;
  scope: 'domestic' | 'international';
  timezone: string;
  summary: string;
  imageUrl: string | null;
}

export class PublicDestinationListDto {
  items: PublicDestinationDto[];
}

export class AvailableDayDto {
  date: string;
  state: 'open' | 'closed' | 'full';
}

export class AvailabilityDto {
  timezone: string;
  days: AvailableDayDto[];
}

export class CreateDestinationDto {
  @Text(80)
  name: string;
  @Text(80)
  country: string;
  @IsIn(SCOPES)
  scope: 'domestic' | 'international';
  @Text(60)
  timezone: string;
  @Text(1000, 0)
  summary: string;
}

export class UpdateDestinationDto {
  @IsOptional()
  @Text(80)
  name?: string;
  @IsOptional()
  @Text(80)
  country?: string;
  @IsOptional()
  @IsIn(SCOPES)
  scope?: 'domestic' | 'international';
  @IsOptional()
  @Text(60)
  timezone?: string;
  @IsOptional()
  @Text(1000, 0)
  summary?: string;
  @ValidateIf((o: UpdateDestinationDto) => o.imageFileId !== null && o.imageFileId !== undefined)
  @IsUUID()
  imageFileId?: string | null;
  @IsOptional()
  @IsBoolean()
  active?: boolean;
  /** Null means no limit. */
  @ValidateIf((o: UpdateDestinationDto) => o.maxTripsPerStartDate !== null && o.maxTripsPerStartDate !== undefined)
  @IsInt()
  @Min(1)
  @Max(1000)
  maxTripsPerStartDate?: number | null;
}

export class AdminDestinationDto extends PublicDestinationDto {
  imageFileId: string | null;
  active: boolean;
  maxTripsPerStartDate: number | null;
  packages: number;
  vendors: number;
}

export class AdminDestinationListDto {
  items: AdminDestinationDto[];
}

export class CalendarDayDto extends AvailableDayDto {
  /** True when the admin closed it, as opposed to the notice period. */
  blocked: boolean;
  reason: string;
  starting: number;
}

export class CalendarDto {
  timezone: string;
  maxTripsPerStartDate: number | null;
  days: CalendarDayDto[];
}

export class BlockDateDto {
  @Matches(DATE, { message: 'Use a date like 2027-02-14' })
  date: string;
  @IsOptional()
  @Text(200, 0)
  reason?: string;
}

export class BlockedDatesDto {
  @IsArray()
  @ArrayMaxSize(400)
  @ValidateNested({ each: true })
  @Type(() => BlockDateDto)
  block: BlockDateDto[];
  @IsArray()
  @ArrayMaxSize(400)
  @Matches(DATE, { each: true, message: 'Use a date like 2027-02-14' })
  unblock: string[];
}
