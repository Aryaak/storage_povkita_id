import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  check() {
    return { status: 'ok', service: 'storage_povkita_id', time: new Date().toISOString() };
  }
}
