import {
    Controller, Get, Post, Patch, Body, Param, UseGuards, Req,
} from '@nestjs/common';
import { ReclamationsInternesService } from './reclamations-internes.service';
import { CreateReclamationInterneDto } from './dto/create-reclamation-interne.dto';
import { UpdateReclamationInterneDto } from './dto/update-reclamation-interne.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('reclamations-internes')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReclamationsInternesController {
    constructor(private readonly service: ReclamationsInternesService) { }

    @Post()
    @Roles('responsable')
    create(@Body() dto: CreateReclamationInterneDto, @Req() req) {
        const { userId, institutId } = req.user;
        return this.service.create(dto, userId, institutId);
    }

    @Get('mine')
    @Roles('responsable')
    findMine(@Req() req) {
        return this.service.findMine(req.user.userId);
    }

    @Get('recues')
    @Roles('admin')
    findForAdmin(@Req() req) {
        return this.service.findForAdmin(req.user.institutId);
    }

    @Patch(':id')
    @Roles('admin')
    update(@Param('id') id: string, @Body() dto: UpdateReclamationInterneDto, @Req() req) {
        return this.service.updateByAdmin(+id, req.user.userId, dto);
    }

    @Patch(':id/transferer')
    @Roles('admin')
    transferer(@Param('id') id: string, @Req() req) {
        const { userId, institutId, institutNom } = req.user;
        return this.service.transfererVersSuperAdmin(+id, userId, institutId, institutNom);
    }


}