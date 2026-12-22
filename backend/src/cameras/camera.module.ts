import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule'; // ✅ NOUVEAU
import { CameraService } from './camera.service';
import { CameraController } from './camera.controller';
import { CameraGateway } from './camera.gateway'; // ✅ NOUVEAU
import { Camera } from './camera.entity';
import { Device } from '../capteurs/entities/device.entity';


@Module({
  imports: [
    TypeOrmModule.forFeature([Camera, Device]),
    ScheduleModule.forRoot(), // ✅ Active les Cron Jobs
  ],
  controllers: [CameraController],
  providers: [CameraService, CameraGateway], // ✅ Gateway ajouté
  exports: [CameraService],
})
export class CameraModule { }