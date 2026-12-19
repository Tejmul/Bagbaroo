import { Body, Controller, Get, Param, Patch, Put } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { PolicyDto, PolicyParam, SettingsDto, UpdatePolicyDto, UpdateSettingsDto } from './settings.dto.js';
import { SettingsService } from './settings.service.js';

@Controller('admin')
@Roles('admin')
export class AdminSettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get('settings')
  get(): Promise<SettingsDto> {
    return this.settings.get();
  }

  @Patch('settings')
  update(@CurrentActor() actor: AdminActor, @Body() body: UpdateSettingsDto): Promise<SettingsDto> {
    return this.settings.update(actor, body);
  }

  @Put('policies/:kind')
  updatePolicy(
    @CurrentActor() actor: AdminActor,
    @Param() { kind }: PolicyParam,
    @Body() body: UpdatePolicyDto,
  ): Promise<PolicyDto> {
    return this.settings.updatePolicy(actor, kind, body.doc);
  }
}
