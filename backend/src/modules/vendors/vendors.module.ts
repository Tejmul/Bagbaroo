import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { AdminVendorsController } from './admin.vendors.controller.js';
import { PublicPartnersController } from './public.partners.controller.js';
import { VendorProfileController } from './vendor.profile.controller.js';
import { VendorsRepository } from './vendors.repository.js';
import { VendorsService } from './vendors.service.js';

@Module({
  imports: [AuditModule, AuthModule, NotificationsModule],
  controllers: [VendorProfileController, AdminVendorsController, PublicPartnersController],
  providers: [VendorsRepository, VendorsService],
})
export class VendorsModule {}
