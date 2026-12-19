import { Controller, Get, Param } from '@nestjs/common';
import { Public } from '../../common/auth/decorators.js';
import { PolicyDto, PolicyParam } from './settings.dto.js';
import { SettingsService } from './settings.service.js';

@Controller('public/policies')
@Public()
export class PublicPoliciesController {
  constructor(private readonly settings: SettingsService) {}

  @Get(':kind')
  get(@Param() { kind }: PolicyParam): Promise<PolicyDto> {
    return this.settings.policy(kind);
  }
}
