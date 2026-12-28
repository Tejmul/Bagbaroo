import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsIn, IsString, IsUUID, Length, Matches, MaxLength, MinLength } from 'class-validator';
import { LowercaseEmail, MobilePhone, Phone, Text } from '../../common/dto/validators.js';

export class SendOtpDto {
  @MobilePhone()
  phone: string;
  @IsString()
  @MaxLength(2048)
  botToken: string;
}

export class VerifyOtpDto {
  @MobilePhone()
  phone: string;
  @Matches(/^\d{4,10}$/, { message: 'Enter the code from the SMS' })
  code: string;
}

export class PasswordLoginDto {
  @LowercaseEmail()
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(254)
  email: string;
  @IsString()
  @MinLength(1, { message: 'Enter your password' })
  @MaxLength(200)
  password: string;
}

export class TokenDto {
  @IsString()
  @Length(43, 43, { message: 'This link is not valid' })
  token: string;
}

export class AcceptInvitationDto extends TokenDto {
  @IsString()
  @MinLength(10, { message: 'Use at least 10 characters' })
  @MaxLength(200)
  password: string;
  @Text(120)
  companyName: string;
  @Text(120)
  contactPerson: string;
  @Phone()
  contactPhone: string;
}

export class ForgotPasswordDto {
  @LowercaseEmail()
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(254)
  email: string;
  @IsString()
  @MaxLength(2048)
  botToken: string;
}

export class ResetPasswordDto extends TokenDto {
  @IsString()
  @MinLength(10, { message: 'Use at least 10 characters' })
  @MaxLength(200)
  password: string;
}

export class DemoLoginDto {
  @IsIn(['user', 'vendor', 'admin'])
  as: 'user' | 'vendor' | 'admin';
}

export class LoginCodeDto {
  @IsUUID()
  challengeId: string;
  /** From the authenticator app, or one of the recovery codes. */
  @Text(20, 6)
  code: string;
}

export class SessionProfileDto {
  id: string;
  role: 'user' | 'vendor' | 'admin';
  displayName: string;
  vendorStatus?: 'invited' | 'pending' | 'active' | 'suspended';
}

export class SessionDto {
  accessToken: string;
  profile: SessionProfileDto;
}

export class OtpSessionDto extends SessionDto {
  isNew: boolean;
}

/** What signing in by email leads to. Exactly one of the two is set. */
export class EmailLoginDto {
  /** The person is signed in. */
  @ApiProperty({ type: SessionDto, nullable: true })
  session: SessionDto | null;
  /** A code from the authenticator app is still needed; send it with this id. */
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  challengeId: string | null;
}

export class InvitationEmailDto {
  email: string;
}
