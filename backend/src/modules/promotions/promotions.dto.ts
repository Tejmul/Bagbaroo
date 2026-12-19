import { IsBoolean, IsISO8601, IsOptional, IsUUID, ValidateIf } from 'class-validator';
import { Text } from '../../common/dto/validators.js';
import { PublicDestinationDto } from '../destinations/destinations.dto.js';
import { PublicPackageCardDto } from '../packages/packages.dto.js';

const given = (key: string) => (o: object) => {
  const value = (o as Record<string, unknown>)[key];
  return value !== null && value !== undefined;
};

export class PublicPromotionDto {
  id: string;
  title: string;
  body: string;
  imageUrl: string | null;
  packageSlug: string | null;
}

export class HomeDto {
  promotions: PublicPromotionDto[];
  featuredPackages: PublicPackageCardDto[];
  destinations: PublicDestinationDto[];
}

export class CreatePromotionDto {
  @Text(120)
  title: string;
  @Text(400, 0)
  body: string;
  @ValidateIf(given('imageFileId'))
  @IsUUID()
  imageFileId?: string | null;
  @ValidateIf(given('packageId'))
  @IsUUID()
  packageId?: string | null;
  @IsISO8601({ strict: true })
  startsAt: string;
  @IsISO8601({ strict: true })
  endsAt: string;
  @IsBoolean()
  active: boolean;
}

export class UpdatePromotionDto {
  @IsOptional()
  @Text(120)
  title?: string;
  @IsOptional()
  @Text(400, 0)
  body?: string;
  @ValidateIf(given('imageFileId'))
  @IsUUID()
  imageFileId?: string | null;
  @ValidateIf(given('packageId'))
  @IsUUID()
  packageId?: string | null;
  @IsOptional()
  @IsISO8601({ strict: true })
  startsAt?: string;
  @IsOptional()
  @IsISO8601({ strict: true })
  endsAt?: string;
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class AdminPromotionDto {
  id: string;
  title: string;
  body: string;
  imageFileId: string | null;
  imageUrl: string | null;
  packageId: string | null;
  packageTitle: string | null;
  startsAt: Date;
  endsAt: Date;
  active: boolean;
}

export class AdminPromotionListDto {
  items: AdminPromotionDto[];
}
