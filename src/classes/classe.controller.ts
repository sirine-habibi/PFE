import { Controller, Get, Post, Patch, Delete, Body, Param, ParseIntPipe, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ClasseService } from './classe.service';

@Controller('classes')
export class ClasseController {
  constructor(private readonly classeService: ClasseService) { }

  @Post()
  async create(@Body() body: any) {
    return this.classeService.create(body);
  }

  @Get('institut/:institutId')
  async findByInstitut(@Param('institutId', ParseIntPipe) institutId: number) {
    return this.classeService.findByInstitut(institutId);
  }

  // Étudiants, enseignants et emploi du temps d'une classe (données personnelles : token requis)
  @Get(':id/details')
  @UseGuards(JwtAuthGuard)
  async details(@Param('id', ParseIntPipe) id: number) {
    return this.classeService.findDetails(id);
  }

  @Patch(':id')
  async update(@Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.classeService.update(id, body);
  }

  @Delete(':id')
  async delete(@Param('id', ParseIntPipe) id: number) {
    return this.classeService.delete(id);
  }
}