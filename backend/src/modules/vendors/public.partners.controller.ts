import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Public } from '../../common/auth/decorators.js';
import { PartnerApplicationBody } from './vendors.dto.js';
import { VendorsService } from './vendors.service.js';

@Controller('public/partner-applications')
@Public()
export class PublicPartnersController {
  constructor(private readonly vendors: VendorsService) {}

  @Post()
  @HttpCode(204)
  async apply(@Body() body: PartnerApplicationBody): Promise<void> {
    await this.vendors.apply(body);
  }
}
