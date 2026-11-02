import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats/:institutId')
  async getStats(@Param('institutId', ParseIntPipe) institutId: number) {
    return this.dashboardService.getStats(institutId);
  }
}