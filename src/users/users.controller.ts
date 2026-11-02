import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Patch,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { CreateResponsableDto } from './dto/create-responsable.dto';
import { CreateAdminDto } from './dto/create-admin.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('users')
export class UsersController {
  constructor(private usersService: UsersService) { }

  // ============================================================
  // BLOC 1 — ROUTES GET STATIQUES (sans paramètre dynamique)
  // ============================================================

  @UseGuards(JwtAuthGuard)
  @Get('stats')
  async getStats() {
    return this.usersService.getGlobalStats();
  }

  @UseGuards(JwtAuthGuard)
  @Get('enseignants/institut/:institutId')
  async getEnseignantsByInstitut(
    @Param('institutId', ParseIntPipe) institutId: number,
  ) {
    return this.usersService.getEnseignantsByInstitut(institutId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('enseignants')
  async getEnseignants() {
    return this.usersService.getEnseignants();
  }

  @UseGuards(JwtAuthGuard)
  @Get('admins')
  async getAllAdmins() {
    return this.usersService.getAdmins();
  }

  @UseGuards(JwtAuthGuard)
  @Get('responsables')
  async findAllResponsables(@Query('institutId') institutId?: string) {
    return this.usersService.findUsersByRole(
      'responsable',
      institutId ? Number(institutId) : undefined,
    );
  }

  // ============================================================
  // BLOC 2 — ROUTES POST STATIQUES
  // ============================================================

  @UseGuards(JwtAuthGuard)
  @Post('enseignant')
  async createEnseignant(
    @Body()
    body: {
      nom: string;
      prenom: string;
      emailPersonnel: string;
      telephone: string;
      institutId: number;
    },
  ) {
    return this.usersService.createEnseignant(
      body.nom,
      body.prenom,
      body.emailPersonnel,
      body.telephone,
      body.institutId,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('responsable')
  async createResponsable(@Body() createResponsableDto: CreateResponsableDto) {
    return this.usersService.createResponsable(createResponsableDto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('register-admin')
  async registerAdmin(@Body() body: CreateAdminDto) {
    return this.usersService.createAdmin(body);
  }

  // ⚠️ PAS de guard ici : appelée via le lien email, sans session active
  @Post('change-password-with-token')
  async changePasswordWithToken(
    @Body() body: { token: string; newPassword: string },
  ) {
    return this.usersService.changePasswordWithToken(
      body.token,
      body.newPassword,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  async create(@Body() createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  // ============================================================
  // BLOC 3 — ROUTES AVEC SOUS-RESSOURCE STATIQUE
  // Ces routes DOIVENT être avant @Patch(':id') et @Delete(':id')
  // ============================================================

  @UseGuards(JwtAuthGuard)
  @Patch('responsables/:id')
  async updateResponsable(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateData: UpdateUserDto,
  ) {
    return this.usersService.updateUser(id, updateData);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('responsables/:id')
  async deleteResponsable(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.deleteUser(id);
  }

  // ============================================================
  // BLOC 4 — ROUTES DYNAMIQUES (TOUJOURS EN DERNIER)
  // ============================================================

  @UseGuards(JwtAuthGuard)
  @Post(':id/reset-password')
  async reset(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.resetPassword(id);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id/block')
  async toggleBlock(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.toggleBlockStatus(id);
  }
  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  async updateUser(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateUserDto,
  ) {
    return this.usersService.updateUser(id, body);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async deleteUser(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.deleteUser(id);
  }
}