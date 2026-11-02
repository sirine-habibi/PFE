import {
    Controller, Get, Post, Patch, Delete, Param, Body, UseGuards,
    UseInterceptors, UploadedFile, ParseIntPipe, BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { OtaService } from './ota.service';
import { FirmwareService } from './firmware.service';
import { UploadFirmwareDto } from './dto/upload-firmware.dto';
import { multerFirmwareOptions } from './config/multer-firmware.config';

@Controller('superadmin/ota')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
export class SuperAdminOtaController {
    constructor(
        private readonly ota: OtaService,
        private readonly firmware: FirmwareService,
    ) { }

    // ── Gestion des firmwares ──
    @Get('firmwares')
    list() {
        return this.firmware.findAll();
    }

    @Get('firmwares/active')
    active() {
        return this.firmware.getActive();
    }

    @Post('firmwares/upload')
    @UseInterceptors(FileInterceptor('firmware', multerFirmwareOptions))
    upload(@UploadedFile() file: Express.Multer.File, @Body() dto: UploadFirmwareDto) {
        if (!file) throw new BadRequestException('Fichier .bin requis.');
        return this.firmware.upload(file, dto.version, dto.notes);
    }

    @Patch('firmwares/:id/activer')
    setActive(@Param('id', ParseIntPipe) id: number) {
        return this.firmware.setActive(id);
    }

    @Delete('firmwares/:id')
    remove(@Param('id', ParseIntPipe) id: number) {
        return this.firmware.remove(id);
    }

    // ── Déclenchement OTA (les 3 portées) ──
    @Post('device/:deviceId')
    updateDevice(@Param('deviceId') deviceId: string) {
        return this.ota.updateOneDevice(deviceId);
    }

    @Post('institut/:institutId')
    updateInstitut(@Param('institutId', ParseIntPipe) institutId: number) {
        return this.ota.updateInstitut(institutId);
    }

    @Post('all')
    updateAll() {
        return this.ota.updateAll();
    }
}