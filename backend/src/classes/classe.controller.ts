import {
  Controller, Get, Post, Patch, Delete, Body, Param, ParseIntPipe, UseGuards, Req,
  ForbiddenException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ClasseService } from './classe.service';

interface AuthRequest {
  user: {
    userId: number;
    role: string;
    institutId: number;
    departementId: number;
  };
}


@Controller('classes')
export class ClasseController {
  constructor(private readonly classeService: ClasseService) { }

  @Post()
  async create(@Body() body: any) {
    return this.classeService.create(body);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  async findClasses(@Req() req: AuthRequest) {
    const { userId, role, institutId, departementId } = req.user;

    if (!['admin', 'responsable', 'enseignant'].includes(role)) {
      throw new ForbiddenException('Accès refusé.');
    }

    if (!institutId) {
      throw new ForbiddenException('Institut non autorisé.');
    }

    return this.classeService.findClassesPourUtilisateur(
      userId,
      institutId,
      departementId,
      role,
    );
  }

  // Étudiants, enseignants et emploi du temps d'une classe (données personnelles : token requis)
  @Get(':id/details')
  @UseGuards(JwtAuthGuard)
  async details(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthRequest,
  ) {
    const { userId, role, institutId, departementId } = req.user;

    if (!['admin', 'responsable', 'enseignant'].includes(role)) {
      throw new ForbiddenException('Accès refusé.');
    }

    return this.classeService.findDetailsPourUtilisateur(
      id,
      userId,
      institutId,
      departementId,
      role,
    );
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