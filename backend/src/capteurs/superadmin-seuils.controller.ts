import { Controller, Get, Put, Param, Body, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { SeuilsService } from './seuils.service';
import { UpdateSeuilDto } from './dto/update-seuil.dto';

@Controller('superadmin/seuils')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin')
export class SuperAdminSeuilsController {
    constructor(private readonly seuils: SeuilsService) { }
    @Get() getAll() { return this.seuils.getAll(); }
    @Put(':capteur') update(@Param('capteur') c: string, @Body() dto: UpdateSeuilDto) { return this.seuils.update(c, dto); }
}