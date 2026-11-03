import { Controller, Post, Get, Put, Delete, Body, Param, ParseIntPipe } from '@nestjs/common';
import { SallesService } from './salles.service';
import { CreateSalleDto } from './dto/create-salle.dto';
import { UpdateSalleDto } from './dto/update-salle.dto';

@Controller('salles')
export class SallesController {
  constructor(private readonly sallesService: SallesService) { }

  @Get()
  async getSalles() {
    return this.sallesService.getSalles();
  }

  @Get('institut/:institutId')
  async getSallesByInstitut(@Param('institutId', ParseIntPipe) institutId: number) {
    return this.sallesService.findByInstitut(institutId);
  }

  @Post()
  async createSalle(@Body() dto: CreateSalleDto) {
    return this.sallesService.createSalle(
      dto.nom,
      dto.capacite,
      dto.type,
      dto.camera_id,
      dto.description,
      dto.institutId,
      dto.deviceId,
    );
  }

  @Put(':id')
  async updateSalle(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateSalleDto) {
    return this.sallesService.updateSalle(
      id,
      dto.nom,
      dto.capacite,
      dto.type,
      dto.camera_id,
      dto.description,
      dto.deviceId,
    );
  }

  @Delete(':id')
  async deleteSalle(@Param('id', ParseIntPipe) id: number) {
    return this.sallesService.deleteSalle(id);
  }

  @Get(':id')
  async getSalle(@Param('id', ParseIntPipe) id: number) {
    return this.sallesService.findOne(id);
  }
}