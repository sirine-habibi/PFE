import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, Req,
} from '@nestjs/common';
import { ReclamationsService } from './reclamations.service';
import { CreateReclamationDto } from './dto/create-reclamation.dto';
import { UpdateReclamationDto } from './dto/update-reclamation.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('reclamations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReclamationsController {
  constructor(private readonly service: ReclamationsService) { }

  @Post()
  @Roles('admin')
  create(@Body() dto: CreateReclamationDto, @Req() req) {
    const { userId, institutId, institutNom } = req.user;
    return this.service.create(dto, userId, institutId, institutNom);
  }

  @Get()
  @Roles('super_admin')
  findAll(@Query('statut') statut?: string, @Query('priorite') priorite?: string) {
    return this.service.findAll(statut, priorite);
  }

  @Get('mine')
  @Roles('admin')
  findMine(@Req() req) {
    return this.service.findMine(req.user.institutId);
  }

  @Get('stats')
  @Roles('super_admin')
  getStats() {
    return this.service.getStats();
  }

  @Get(':id')
  @Roles('super_admin', 'admin')
  findOne(@Param('id') id: string) {
    return this.service.findOne(+id);
  }

  @Patch(':id')
  @Roles('super_admin')
  update(@Param('id') id: string, @Body() dto: UpdateReclamationDto) {
    return this.service.updateBySuperAdmin(+id, dto);
  }

  @Delete(':id')
  @Roles('admin')
  remove(@Param('id') id: string, @Req() req) {
    return this.service.remove(+id, req.user.institutId);
  }
}