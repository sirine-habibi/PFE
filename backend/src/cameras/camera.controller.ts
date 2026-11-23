import {
  Controller, Post, Get, Delete, Body,
  Param, Patch, ParseIntPipe,
} from '@nestjs/common';
import { CameraService } from './camera.service';
import { Camera } from './camera.entity';

@Controller('cameras')
export class CameraController {
  constructor(private readonly cameraService: CameraService) { }

  @Post()
  async create(@Body() data: any) {
    return await this.cameraService.create(data);
  }

  @Get()
  findAll() {
    return this.cameraService.findAll();
  }

  @Get('institut/:institutId')
  findByInstitut(@Param('institutId', ParseIntPipe) institutId: number) {
    return this.cameraService.findByInstitut(institutId);
  }

  // Recuperer la camera USB d'une salle
  @Get('salle/:salleId')
  findUsbBySalle(
    @Param('salleId', ParseIntPipe) salleId: number,
  ) {
    return this.cameraService.findUsbBySalle(salleId);
  }


  @Get(':id/test')
  testConnection(@Param('id', ParseIntPipe) id: number) {
    return this.cameraService.testConnection(id);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.cameraService.remove(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateData: Partial<Camera>) {
    return this.cameraService.update(+id, updateData);
  }


  @Post('usb/status')
  updateUsbStatus(
    @Body() data: {
      cameraId: number;
      index: number;
      connected: boolean;
    },
  ) {
    return this.cameraService.updateUsbStatus(data);
  }
}