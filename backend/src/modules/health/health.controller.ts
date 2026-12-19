import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { Public } from '../../common/auth/decorators.js';
import { HealthDto } from './health.dto.js';
import { HealthService } from './health.service.js';

@Controller('health')
@Public()
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /** For the host's checks. Says only whether the API can work. */
  @Get()
  async check(): Promise<HealthDto> {
    try {
      await this.health.check();
    } catch {
      throw new ServiceUnavailableException();
    }
    return { status: 'ok' };
  }
}
