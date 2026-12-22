import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/users.entity';
import { Institut } from '../instituts/institut.entity';
import { Device } from '../capteurs/entities/device.entity';
import { Firmware } from '../capteurs/entities/firmware.entity';
import { Reclamation } from '../reclamations/reclamation.entity';
import { SuperAdminDashboardController } from './super-admin-dashboard.controller';
import { SuperAdminDashboardService } from './super-admin-dashboard.service';

@Module({
    imports: [TypeOrmModule.forFeature([User, Institut, Device, Firmware, Reclamation])],
    controllers: [SuperAdminDashboardController],
    providers: [SuperAdminDashboardService],
})
export class SuperAdminDashboardModule { }