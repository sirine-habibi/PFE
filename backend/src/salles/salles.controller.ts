
import {
  Controller,
  Post,
  Get,
  Put,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
  Req,
  ForbiddenException,
} from '@nestjs/common';

import type { Request } from 'express';
import { SallesService } from './salles.service';
import { CreateSalleDto } from './dto/create-salle.dto';
import { UpdateSalleDto } from './dto/update-salle.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('salles')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SallesController {
  constructor(private readonly sallesService: SallesService) { }

  // Consultation réservée aux utilisateurs authentifiés
  @Get()
  async getSalles(@Req() req: Request) {
    const user = req.user as any;

    if (user.role === 'super_admin') {
      return this.sallesService.countSalles();
    }

    if (user.role === 'admin') {
      return this.sallesService.findByInstitut(user.institutId);
    }

    throw new ForbiddenException('Accès non autorisé.');
  }

  // Consultation des salles de son institut
  @Get('institut/:institutId')
  @Roles('admin')
  async getSallesByInstitut(
    @Param('institutId', ParseIntPipe) institutId: number,
    @Req() req: Request,
  ) {
    const user = req.user as any;

    if (user.institutId !== institutId) {
      throw new ForbiddenException('Accès à cet institut interdit.');
    }

    return this.sallesService.findByInstitut(institutId);
  }

  // Création réservée à l'administrateur
  @Post()
  @Roles('admin')
  async createSalle(@Body() dto: CreateSalleDto, @Req() req: Request) {
    const user = req.user as any;

    if (user.institutId !== dto.institutId) {
      throw new ForbiddenException(
        'Vous ne pouvez créer des salles que dans votre institut.',
      );
    }

    return this.sallesService.createSalle(
      dto.nom,
      dto.capacite,
      dto.type,
      dto.camera_id,
      dto.description,
      user.institutId,
      dto.deviceId,
    );
  }



  // Génération des identifiants IA d'une salle existante
  @Post(':id/ai-credentials')
  @Roles('admin')
  async generateAiCredentials(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
  ) {
    const user = req.user as any;

    return this.sallesService.generateAiCredentialsForInstitut(
      id,
      user.institutId,
    );
  }


  @Post(':id/ai-credentials/rotate')
  @Roles('admin')
  async regenerateAiCredentials(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
  ) {
    const user = req.user as any;

    return this.sallesService.regenerateAiCredentialsForInstitut(
      id,
      user.institutId,
    );
  }


  // Modification réservée à l'administrateur
  @Put(':id')
  @Roles('admin')
  async updateSalle(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSalleDto,
    @Req() req: Request,
  ) {
    const user = req.user as any;

    return this.sallesService.updateSalleForInstitut(
      id,
      user.institutId,
      dto.nom,
      dto.capacite,
      dto.type,
      dto.camera_id,
      dto.description,
      dto.deviceId,
    );
  }

  // Suppression réservée à l'administrateur
  @Delete(':id')
  @Roles('admin')
  async deleteSalle(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
  ) {
    const user = req.user as any;

    return this.sallesService.deleteSalleForInstitut(
      id,
      user.institutId,
    );
  }

  // Consultation d'une salle de son institut
  @Get(':id')
  @Roles('admin')
  async getSalle(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: Request,
  ) {
    const user = req.user as any;

    return this.sallesService.findOneForInstitut(
      id,
      user.institutId,
    );
  }
}
