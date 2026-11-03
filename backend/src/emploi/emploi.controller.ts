import { Controller, Post, Get, Put, Delete, Body, Param, UploadedFile, UseInterceptors, ParseIntPipe,Res } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { EmploiService } from './emploi.service';


@Controller('emploi')
export class EmploiController {
  constructor(private readonly emploiService: EmploiService) {}

  /**
   * Créer un créneau unique
   */
  @Post()
  async createCreneau(@Body() body: any) {
    return this.emploiService.createCreneau(
      Number(body.enseignantId),
      body.salleId ? Number(body.salleId) : null, // Gère le cas "Pause" (salle null)
      body.matiere,
      body.jour,
      body.heureDebut,
      body.heureFin,
      body.type,
     body.classeId ? Number(body.classeId) : null,
      Number(body.institutId),
    );
  }

  /**
   * Création massive (LOGIQUE 100+ PROFS)
   * Reçoit un tableau d'objets créneaux
   */
  @Post('bulk')
async createBulk(@Body() body: any) {
  return this.emploiService.createBulkCreneaux(body.items, Number(body.institutId));
}

  /**
   * Liste complète pour l'admin
   */
  @Get()
  async getAllCreneaux() {
    return this.emploiService.getAllCreneaux();
  }

  /**
   * Emploi du temps d'un prof spécifique
   */
  @Get('enseignant/:id')
  async getCreneauxByEnseignant(@Param('id', ParseIntPipe) id: number) {
    return this.emploiService.getCreneauxByEnseignant(id);
  }

  @Get('institut/:institutId')
async getEmploiByInstitut(@Param('institutId', ParseIntPipe) institutId: number) {
  return this.emploiService.findByInstitut(institutId);
}
  /**
   * Mise à jour d'un créneau
   */
  @Put(':id')
  async updateCreneau(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any
  ) {
    return this.emploiService.updateCreneau(
      id,
      Number(body.enseignantId),
      body.salleId ? Number(body.salleId) : null,
      body.matiere,
      body.jour,
      body.heureDebut,
      body.heureFin,
      body.type,
      body.classeId ? Number(body.classeId) : null,
    );
  }

  /**
   * Suppression
   */
  @Delete(':id')
  async deleteCreneau(@Param('id', ParseIntPipe) id: number) {
    return this.emploiService.deleteCreneau(id);
  }

 
  /**
   * EXPORT TEMPLATE : Pour que l'admin sache quel format Excel utiliser
   */
 @Get('template')
async downloadTemplate(@Res() res) {
  const buffer = await this.emploiService.generateTemplate();
  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': 'attachment; filename=modele_emploi.xlsx',
    'Content-Length': buffer.length,
  });
  res.end(buffer);
}
}