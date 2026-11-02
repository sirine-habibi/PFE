import { Controller, Get, Patch, Param, Body, Query, UseGuards, Delete } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { DevicesService } from './devices.service';
import { AlertesService } from './alertes.service';
import { AttribuerDeviceDto } from './dto/attribuer-device.dto';

@Controller('superadmin/devices')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
export class SuperAdminDevicesController {
    constructor(
        private readonly devices: DevicesService,
        private readonly alertes: AlertesService,
    ) { }

    @Get()
    list(@Query('institutId') i?: string, @Query('q') q?: string) {
        return this.devices.findAll({ institutId: i ? +i : undefined, q });
    }

    @Get('stats')
    stats() {
        return this.devices.stats();
    }

    @Get('par-institut')
    parInstitut() {
        return this.devices.statsParInstitut();
    }
    @Get('non-attribues')
    listerNonAttribues() {
        return this.devices.findNonAttribues();
    }

    @Patch(':deviceId/attribuer')
    attribuer(@Param('deviceId') deviceId: string, @Body() dto: AttribuerDeviceDto) {
        return this.devices.attribuerInstitut(deviceId, dto.institutId);
    }
    // ⚠️ doit rester AVANT 'alertes' pour ne pas être capté par une route plus générique
    @Get('alertes/par-institut')
    alertesParInstitut() {
        return this.alertes.statsParInstitut();
    }

    @Get('alertes')
    listerAlertes(                       // ★ renommée
        @Query('institutId') institutId?: string,
        @Query('resolue') resolue?: string,
        @Query('limit') limit?: string,
    ) {
        return this.alertes.listerToutes({
            institutId: institutId ? +institutId : undefined,
            resolue: resolue === undefined ? false : resolue === 'true', // actives par défaut
            limit: limit ? +limit : 100,
        });
    }

    @Patch(':deviceId/actif')
    toggleActif(@Param('deviceId') deviceId: string, @Body('actif') actif: boolean) {
        return this.devices.toggleActif(deviceId, actif);
    }

    @Patch(':deviceId/archiver')
    archiver(@Param('deviceId') deviceId: string, @Body('raison') raison?: string) {
        return this.devices.archiverDevice(deviceId, raison);
    }

    @Patch(':deviceId/desarchiver')
    desarchiver(@Param('deviceId') deviceId: string) {
        return this.devices.desarchiverDevice(deviceId);
    }

    @Get('archives')
    listerArchives() {
        return this.devices.findArchives();
    }

    @Delete(':deviceId')
    supprimer(@Param('deviceId') deviceId: string) {
        return this.devices.supprimerDefinitivement(deviceId);
    }
}