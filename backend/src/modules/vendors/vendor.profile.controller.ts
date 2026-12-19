import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import type { VendorActor } from '../../common/auth/actor.js';
import { AllowInactiveVendor, CurrentActor, Roles } from '../../common/auth/decorators.js';
import { AuthService } from '../auth/auth.service.js';
import { ChangePasswordDto, UpdateVendorProfileDto, VendorProfileDto } from './vendors.dto.js';
import { VendorsService } from './vendors.service.js';

@Controller('vendor/profile')
@Roles('vendor')
@AllowInactiveVendor()
export class VendorProfileController {
  constructor(
    private readonly vendors: VendorsService,
    private readonly auth: AuthService,
  ) {}

  @Get()
  get(@CurrentActor() actor: VendorActor): Promise<VendorProfileDto> {
    return this.vendors.profile(actor);
  }
  @Patch()
  update(@CurrentActor() actor: VendorActor, @Body() body: UpdateVendorProfileDto): Promise<VendorProfileDto> {
    return this.vendors.updateProfile(actor, body);
  }
  @Post('password')
  @HttpCode(204)
  async changePassword(@CurrentActor() actor: VendorActor, @Body() body: ChangePasswordDto): Promise<void> {
    await this.auth.changePassword(actor, body.currentPassword, body.newPassword);
  }
}
