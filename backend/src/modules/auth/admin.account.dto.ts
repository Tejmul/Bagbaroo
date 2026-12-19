import { IsString, MaxLength, MinLength } from 'class-validator';
import { Text } from '../../common/dto/validators.js';

export class ConfirmAdminDto {
  @IsString()
  @MinLength(1, { message: 'Enter your password' })
  @MaxLength(200)
  currentPassword: string;
  @Text(20, 6)
  totpCode: string;
}

export class AdminPasswordDto extends ConfirmAdminDto {
  @IsString()
  @MinLength(10, { message: 'Use at least 10 characters' })
  @MaxLength(200)
  newPassword: string;
}

export class NewTotpDto {
  /** For the QR code. */
  uri: string;
  secret: string;
  recoveryCodes: string[];
}

export class AdminSessionDto {
  id: string;
  ip: string;
  userAgent: string;
  lastUsedAt: Date;
  current: boolean;
}

export class AdminSessionListDto {
  items: AdminSessionDto[];
}
