import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { LowercaseEmail, Phone, Text } from '../../common/dto/validators.js';
import { PageQuery } from '../../common/pagination/pagination.dto.js';

export class NamedDto {
  id: string;
  name: string;
}

export class VendorProfileDto {
  id: string;
  email: string;
  companyName: string;
  contactPerson: string;
  contactPhone: string;
  status: 'invited' | 'pending' | 'active' | 'suspended';
  destinations: NamedDto[];
}

export class UpdateVendorProfileDto {
  @Text(120)
  companyName: string;
  @Text(120)
  contactPerson: string;
  @Phone()
  contactPhone: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1, { message: 'Enter your password' })
  @MaxLength(200)
  currentPassword: string;
  @IsString()
  @MinLength(10, { message: 'Use at least 10 characters' })
  @MaxLength(200)
  newPassword: string;
}

export class PartnerApplicationBody {
  @Text(120)
  companyName: string;
  @Text(120)
  contactPerson: string;
  @LowercaseEmail()
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(254)
  email: string;
  @Phone()
  phone: string;
  @Text(300)
  destinations: string;
  @Text(2000, 0)
  message: string;
  @IsString()
  @MaxLength(2048)
  botToken: string;
}

export class VendorsQuery extends PageQuery {
  @IsOptional()
  @IsIn(['pending', 'active', 'suspended'])
  status?: 'pending' | 'active' | 'suspended';
}

export class VendorRecordDto {
  invited: number;
  quoted: number;
  won: number;
}

export class AdminVendorDto extends VendorProfileDto {
  joinedAt: Date;
  record: VendorRecordDto;
}

export class AdminVendorListDto {
  items: AdminVendorDto[];
  nextCursor: string | null;
}

export class InviteVendorDto {
  @LowercaseEmail()
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(254)
  email: string;
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID(undefined, { each: true })
  destinationIds: string[];
}

export class DestinationIdsDto {
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID(undefined, { each: true })
  destinationIds: string[];
}

export class VendorInvitationDto {
  id: string;
  email: string;
  destinationIds: string[];
  expiresAt: Date;
  expired: boolean;
  createdAt: Date;
}

export class VendorInvitationListDto {
  items: VendorInvitationDto[];
}

export class ApplicationsQuery {
  @IsOptional()
  @IsIn(['new', 'approved', 'rejected'])
  status?: 'new' | 'approved' | 'rejected';
}

export class PartnerApplicationDto {
  id: string;
  companyName: string;
  contactPerson: string;
  email: string;
  phone: string;
  destinations: string;
  message: string;
  status: 'new' | 'approved' | 'rejected';
  createdAt: Date;
}

export class PartnerApplicationListDto {
  items: PartnerApplicationDto[];
}
