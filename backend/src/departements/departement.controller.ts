import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, ParseIntPipe, UseGuards,
} from '@nestjs/common';
import { DepartementService } from './departement.service';
import { CreateDepartementDto } from './dto/create-departement.dto';
import { UpdateDepartementDto } from './dto/update-departement.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('departements')
@UseGuards(JwtAuthGuard) // ✅ Sécurise toutes les routes du controller
export class DepartementController {
  constructor(private readonly departementService: DepartementService) { }

  @Post()
  async create(@Body() createDepartementDto: CreateDepartementDto) {
    return this.departementService.create(createDepartementDto);
  }

  @Get()
  async findAll() {
    return this.departementService.findAll();
  }

  @Get('institut/:institutId')
  async getByInstitut(@Param('institutId', ParseIntPipe) institutId: number) {
    return this.departementService.findByInstitut(institutId);
  }

  // ✅ AJOUT — utilisé par le bouton "Modifier" du frontend
  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateDepartementDto: UpdateDepartementDto,
  ) {
    return this.departementService.update(id, updateDepartementDto);
  }

  // ✅ AJOUT — utilisé par le bouton "Supprimer" du frontend
  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number) {
    return this.departementService.remove(id);
  }


  @Get('institut/:institutId/responsables')
  findResponsables(@Param('institutId', ParseIntPipe) institutId: number) {
    return this.departementService.findResponsablesByInstitut(institutId);
  }
}