import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { MoneyDto } from '../../common/dto/common.dto.js';
import { Text } from '../../common/dto/validators.js';
import { IsRichDoc, RichDocDto } from '../../common/rich-text/rich-text.dto.js';
import { PublicDestinationDto } from '../destinations/destinations.dto.js';

const MAX_RATE = 100_000_000; // ten lakh rupees a night

export class SlugParam {
  @Matches(/^[a-z0-9-]{1,80}$/)
  slug: string;
}

export class PublicPackagesQuery {
  @IsOptional()
  @IsUUID()
  destinationId?: string;
  @IsOptional()
  @IsIn(['domestic', 'international'])
  scope?: 'domestic' | 'international';
}

export class PackageDestinationDto {
  id: string;
  slug: string;
  name: string;
  country: string;
  scope: 'domestic' | 'international';
}

export class PublicPackageCardDto {
  id: string;
  slug: string;
  title: string;
  summary: string;
  places: string[];
  destination: PackageDestinationDto;
  imageUrl: string | null;
  /** Lowest adult rate per night. */
  fromRate: MoneyDto;
}

export class PublicPackageListDto {
  items: PublicPackageCardDto[];
}

export class PublicPackageDto extends PublicPackageCardDto {
  imageUrls: string[];
  itinerary: RichDocDto;
  inclusions: RichDocDto;
  exclusions: RichDocDto;
}

export class DestinationPageDto {
  destination: PublicDestinationDto;
  packages: PublicPackageCardDto[];
}

export class CreatePackageDto {
  @IsUUID(undefined, { message: 'Choose a destination' })
  destinationId: string;
  @Text(120)
  title: string;
}

/** Rates are in paise. */
export class UpdatePackageDto {
  @IsOptional()
  @IsUUID()
  destinationId?: string;
  @IsOptional()
  @Text(120)
  title?: string;
  @IsOptional()
  @Text(500, 0)
  summary?: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  places?: string[];
  @IsOptional()
  @IsRichDoc()
  itinerary?: RichDocDto;
  @IsOptional()
  @IsRichDoc()
  inclusions?: RichDocDto;
  @IsOptional()
  @IsRichDoc()
  exclusions?: RichDocDto;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @IsUUID(undefined, { each: true })
  imageFileIds?: string[];
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_RATE)
  rateAdultNight3Star?: number;
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_RATE)
  rateAdultNight4Star?: number;
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_RATE)
  rateAdultNight5Star?: number;
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_RATE)
  rateChildNight?: number;
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_RATE)
  rateBreakfast?: number;
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_RATE)
  rateLunch?: number;
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_RATE)
  rateDinner?: number;
  @IsOptional()
  @IsBoolean()
  featured?: boolean;
}

export class PackageImageDto {
  fileId: string;
  url: string;
}

export class AdminPackageDto {
  id: string;
  slug: string;
  destination: PackageDestinationDto;
  title: string;
  summary: string;
  places: string[];
  itinerary: RichDocDto;
  inclusions: RichDocDto;
  exclusions: RichDocDto;
  images: PackageImageDto[];
  currency: string;
  rateAdultNight3Star: number;
  rateAdultNight4Star: number;
  rateAdultNight5Star: number;
  rateChildNight: number;
  rateBreakfast: number;
  rateLunch: number;
  rateDinner: number;
  status: 'draft' | 'published' | 'archived';
  featured: boolean;
  updatedAt: Date;
}

export class AdminPackageListDto {
  items: AdminPackageDto[];
}
