import {
  Controller, Post, Get, Delete, Body, Param, ParseIntPipe, UploadedFile, UseInterceptors, Query,
  Patch,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { EtudiantService } from './etudiant.service';
import { parse } from 'csv-parse/sync';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Departement } from '../departements/departement.entity';
import { memoryStorage } from 'multer';

@Controller('etudiants')
export class EtudiantController {
  constructor(private readonly etudiantService: EtudiantService,
    @InjectRepository(Departement) private departementRepo: Repository<Departement>,) { }

  // Admin invite un étudiant (avec une classe optionnelle)
  @Post('inviter')
  @UseInterceptors(FileInterceptor('photo', {
    storage: diskStorage({
      destination: './uploads',
      filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, unique + extname(file.originalname));
      },
    }),
  }))
  async inviter(
    @Body() body: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const photoPath = file ? `/uploads/${file.filename}` : undefined;
    return this.etudiantService.inviterEtudiant(
      body.nom,
      body.email,
      Number(body.institutId),
      photoPath,
      undefined,
      body.classeId ? Number(body.classeId) : undefined,
    );
  }

  // Vérification token + identifiant (étudiant)
  @Post('verifier')
  async verifier(@Body() body: { token: string; email: string; identifiant: string }) {
    return this.etudiantService.verifierToken(body.token, body.email, body.identifiant);
  }

  // Compléter profil (étudiant)
  @Post('completer')
  @UseInterceptors(FileInterceptor('photo', {
    storage: diskStorage({
      destination: './uploads',
      filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, unique + extname(file.originalname));
      },
    }),
  }))
  async completer(
    @Body() body: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const photoPath = file ? `/uploads/${file.filename}` : undefined;
    return this.etudiantService.completerProfil(body.token, body, photoPath);
  }

  // Liste des étudiants par institution
  @Get('institut/:institutId')
  async findByInstitut(@Param('institutId', ParseIntPipe) institutId: number) {
    return this.etudiantService.findByInstitut(institutId);
  }


  // Reset identifiant
  @Post(':id/reset-identifiant')
  async resetIdentifiant(@Param('id', ParseIntPipe) id: number) {
    return this.etudiantService.resetIdentifiant(id);
  }
  // Modifier un étudiant (nom, classe)
  @Patch(':id')
  async update(@Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.etudiantService.update(id, body);
  }
  // Supprimer
  @Delete(':id')
  async delete(@Param('id', ParseIntPipe) id: number) {
    return this.etudiantService.delete(id);
  }

  @Post('import-csv')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  async importCsv(@UploadedFile() file: Express.Multer.File, @Body('institutId') institutId: string) {
    const content = file.buffer.toString('utf-8');
    const records = parse(content, {
      columns: ['nom', 'email', 'cin', 'departement'],
      skip_empty_lines: true,
      from_line: 2, // ignore l'en-tête
      trim: true,
    }) as Array<{ nom: string; email: string; cin: string; departement: string }>;

    return this.etudiantService.importCsv(records, Number(institutId), this.departementRepo);
  }

}