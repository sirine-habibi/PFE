import { Controller, Get, Post, Delete, Patch, Param, Query, Body, BadRequestException, ParseIntPipe, UseGuards, Req } from '@nestjs/common';
import { CapteursService } from './capteurs.service';
import { DevicesService } from './devices.service';
import { SeuilsService } from './seuils.service';
import { AlertesService } from './alertes.service';
import { SendCommandDto } from './dto/send-command.dto';
import { AssocierDeviceDto } from './dto/associer-device.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('capteurs')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CapteursController {
    constructor(
        private readonly capteursService: CapteursService,
        private readonly devices: DevicesService,
        private readonly seuils: SeuilsService,
        private readonly alertes: AlertesService,
    ) { }

    private institutOf(req: any): number {
        const id = req.user?.institutId;
        if (!id) throw new BadRequestException('Aucun institut associé à votre compte.');
        return id;
    }

    @Get('devices') getDevices() { return this.capteursService.getDevicesConnectes(); }

    @Get('history/:deviceId')
    getHistory(@Param('deviceId') deviceId: string, @Query('capteur') capteur?: string, @Query('limit') limit?: string) {
        return this.capteursService.getHistorique(deviceId, capteur, limit ? +limit : 100);
    }

    @Get('salle/:salleId/history')
    getHistoryBySalle(@Param('salleId', ParseIntPipe) salleId: number, @Query('capteur') capteur?: string, @Query('limit') limit?: string) {
        return this.capteursService.getHistoriqueBySalle(salleId, capteur, limit ? +limit : 100);
    }

    @Get('seuils') getSeuils() { return this.seuils.getAll(); }          // lecture pour l'admin

    @Get('unassigned') @Roles('admin', 'responsable')
    getUnassigned(@Req() req) { return this.devices.findUnassigned(this.institutOf(req)); }

    @Post('associer') @Roles('admin', 'responsable')
    associer(@Body() dto: AssocierDeviceDto, @Req() req) { return this.devices.linkToSalle(dto.salleId, dto.deviceId, this.institutOf(req)); }

    @Delete('salle/:salleId/device') @Roles('admin', 'responsable')
    dissocier(@Param('salleId', ParseIntPipe) salleId: number, @Req() req) { return this.devices.unlinkFromSalle(salleId, this.institutOf(req)); }

    @Get('alertes') @Roles('admin', 'responsable')
    getAlertes(@Req() req, @Query('resolue') resolue?: string, @Query('limit') limit?: string) {
        return this.alertes.listerPourInstitut(this.institutOf(req), resolue === undefined ? undefined : resolue === 'true', limit ? +limit : 50);
    }

    @Get('alertes/count') @Roles('admin', 'responsable')
    countAlertes(@Req() req) { return this.alertes.compterActives(this.institutOf(req)).then((n) => ({ actives: n })); }

    @Patch('alertes/:id/vue') @Roles('admin', 'responsable')
    marquerVue(@Param('id', ParseIntPipe) id: number, @Req() req) { return this.alertes.marquerVue(id, this.institutOf(req)); }

    @Post(':deviceId/command') @Roles('admin', 'super_admin')
    sendCommand(@Param('deviceId') deviceId: string, @Body() dto: SendCommandDto) {
        const r = this.capteursService.sendCommand(deviceId, dto.command);
        if (!r.success) throw new BadRequestException(r.error);
        return r;
    }

}