import { Controller, Get, Query } from '@nestjs/common';
import type { AdminActor } from '../../common/auth/actor.js';
import { CurrentActor, Roles } from '../../common/auth/decorators.js';
import { AuditListDto, AuditQuery } from './audit.dto.js';
import { AuditService } from './audit.service.js';

@Controller('admin/audit-log')
@Roles('admin')
export class AdminAuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  list(@CurrentActor() actor: AdminActor, @Query() query: AuditQuery): Promise<AuditListDto> {
    return this.audit.list(actor, query);
  }
}
