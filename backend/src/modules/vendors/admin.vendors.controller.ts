import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { IdParam } from '../../common/dto/common.dto.js';
import {
  AdminVendorDto,
  AdminVendorListDto,
  ApplicationsQuery,
  DestinationIdsDto,
  InviteVendorDto,
  PartnerApplicationListDto,
  VendorInvitationListDto,
  VendorsQuery,
} from './vendors.dto.js';
import { VendorsService } from './vendors.service.js';

@Controller('admin')
@Roles('admin')
export class AdminVendorsController {
  constructor(private readonly vendors: VendorsService) {}

  @Get('vendors')
  list(@CurrentActor() actor: AdminActor, @Query() query: VendorsQuery): Promise<AdminVendorListDto> {
    return this.vendors.list(actor, query);
  }
  @Get('vendors/invitations')
  async invitations(@CurrentActor() actor: AdminActor): Promise<VendorInvitationListDto> {
    return { items: await this.vendors.invitations(actor) };
  }
  @Post('vendors/invitations')
  @HttpCode(204)
  async invite(@CurrentActor() actor: AdminActor, @Body() body: InviteVendorDto): Promise<void> {
    await this.vendors.invite(actor, body);
  }
  @Post('vendors/invitations/:id/resend')
  @HttpCode(204)
  async resend(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<void> {
    await this.vendors.resend(actor, id);
  }
  @Delete('vendors/invitations/:id')
  @HttpCode(204)
  async withdraw(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<void> {
    await this.vendors.withdraw(actor, id);
  }
  @Get('vendors/:id')
  get(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<AdminVendorDto> {
    return this.vendors.get(actor, id);
  }
  @Post('vendors/:id/approve')
  @HttpCode(200)
  approve(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<AdminVendorDto> {
    return this.vendors.approve(actor, id);
  }
  @Post('vendors/:id/suspend')
  @HttpCode(200)
  suspend(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<AdminVendorDto> {
    return this.vendors.suspend(actor, id);
  }
  @Post('vendors/:id/reactivate')
  @HttpCode(200)
  reactivate(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<AdminVendorDto> {
    return this.vendors.reactivate(actor, id);
  }
  @Put('vendors/:id/destinations')
  setDestinations(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: DestinationIdsDto,
  ): Promise<AdminVendorDto> {
    return this.vendors.setDestinations(actor, id, body.destinationIds);
  }

  @Get('partner-applications')
  async applications(
    @CurrentActor() actor: AdminActor,
    @Query() query: ApplicationsQuery,
  ): Promise<PartnerApplicationListDto> {
    return { items: await this.vendors.applications(actor, query.status) };
  }
  @Post('partner-applications/:id/approve')
  @HttpCode(204)
  async approveApplication(
    @CurrentActor() actor: AdminActor,
    @Param() { id }: IdParam,
    @Body() body: DestinationIdsDto,
  ): Promise<void> {
    await this.vendors.settle(actor, id, 'approved', body.destinationIds);
  }
  @Post('partner-applications/:id/reject')
  @HttpCode(204)
  async rejectApplication(@CurrentActor() actor: AdminActor, @Param() { id }: IdParam): Promise<void> {
    await this.vendors.settle(actor, id, 'rejected');
  }
}
