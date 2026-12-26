import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/auth.guard';
import { HealthService } from './health.service';

@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  getHealth() {
    return this.healthService.getHealth();
  }

  @Get('ready')
  getReadiness() {
    return this.healthService.getReadiness();
  }
}
