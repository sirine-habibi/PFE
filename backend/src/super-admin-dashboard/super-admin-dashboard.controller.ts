import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { SuperAdminDashboardService } from './super-admin-dashboard.service';

@Controller('super-admin')
@UseGuards(AuthGuard('jwt'))
export class SuperAdminDashboardController {
    constructor(private readonly superAdminDashboardService: SuperAdminDashboardService) { }

    @Get('dashboard')
    async getDashboard(@Req() req: any) {
        await this.superAdminDashboardService.assertSuperAdmin(req.user.userId);
        return this.superAdminDashboardService.getDashboard();
    }
}