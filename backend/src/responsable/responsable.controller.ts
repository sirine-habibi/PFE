import { Controller, Get, Post, Put, Delete, Body, Param, UseGuards, Req, Patch } from '@nestjs/common';
import { ResponsableService } from './responsable.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('responsable')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('responsable')
export class ResponsableController {
    constructor(private readonly service: ResponsableService) { }

    @Get('salles')
    getSalles(@Req() req) {
        return this.service.getSalles(req.user.departementId);
    }

    @Get('classes')
    getClasses(@Req() req) {

        return this.service.getClasses(req.user.departementId);
    }

    @Get('enseignants')
    getEnseignants(@Req() req) {
        return this.service.getEnseignants(req.user.departementId);
    }

    @Get('etudiants')
    getEtudiants(@Req() req) {
        return this.service.getEtudiants(req.user.departementId);
    }

    @Get('emploi')
    getEmploi(@Req() req) {
        return this.service.getEmploi(req.user.departementId);
    }

    @Get('stats')
    getStats(@Req() req) {
        return this.service.getStats(req.user.departementId);
    }

    @Post('salles')
    createSalle(@Body() dto: any, @Req() req) {
        return this.service.createSalle(dto, req.user.departementId, req.user.institutId);
    }

    @Put('salles/:id')
    updateSalle(@Param('id') id: string, @Body() dto: any, @Req() req) {
        return this.service.updateSalle(+id, dto, req.user.departementId);
    }

    @Delete('salles/:id')
    deleteSalle(@Param('id') id: string, @Req() req) {
        return this.service.deleteSalle(+id, req.user.departementId);
    }

    @Get('salles/disponibles')
    getSallesDisponibles(@Req() req) {
        return this.service.getSallesDisponibles(req.user.institutId, req.user.departementId);
    }

    @Patch('salles/:id/assigner')
    assignerSalle(@Param('id') id: string, @Req() req) {
        return this.service.assignerSalle(+id, req.user.departementId, req.user.institutId);
    }

    // ── Classes ──
    @Post('classes')
    createClasse(@Body() dto: any, @Req() req) {
        return this.service.createClasse(dto, req.user.departementId, req.user.institutId);
    }

    @Put('classes/:id')
    updateClasse(@Param('id') id: string, @Body() dto: any, @Req() req) {
        return this.service.updateClasse(+id, dto, req.user.departementId);
    }

    @Delete('classes/:id')
    deleteClasse(@Param('id') id: string, @Req() req) {
        return this.service.deleteClasse(+id, req.user.departementId);
    }

    // ── Enseignants ──
    @Post('enseignants')
    createEnseignant(@Body() dto: any, @Req() req) {
        return this.service.createEnseignant(dto, req.user.departementId, req.user.institutId);
    }

    @Put('enseignants/:id')
    updateEnseignant(@Param('id') id: string, @Body() dto: any, @Req() req) {
        return this.service.updateEnseignant(+id, dto, req.user.departementId);
    }

    @Delete('enseignants/:id')
    deleteEnseignant(@Param('id') id: string, @Req() req) {
        return this.service.deleteEnseignant(+id, req.user.departementId);
    }

    // ── Étudiants ──
    @Post('etudiants')
    createEtudiant(@Body() dto: any, @Req() req) {
        return this.service.createEtudiant(dto, req.user.departementId, req.user.institutId);
    }

    @Put('etudiants/:id')
    updateEtudiant(@Param('id') id: string, @Body() dto: any, @Req() req) {
        return this.service.updateEtudiant(+id, dto, req.user.departementId);
    }

    @Delete('etudiants/:id')
    deleteEtudiant(@Param('id') id: string, @Req() req) {
        return this.service.deleteEtudiant(+id, req.user.departementId);
    }
    @Get('enseignants/disponibles')
    getEnseignantsDisponibles(@Req() req) {
        return this.service.getEnseignantsDisponibles(req.user.institutId);
    }

    @Patch('enseignants/:id/assigner')
    assignerEnseignant(@Param('id') id: string, @Req() req) {
        return this.service.assignerEnseignant(+id, req.user.departementId, req.user.institutId);
    }

    @Post('etudiants/:id/reset-identifiant')
    resetIdentifiantEtudiant(@Param('id') id: string, @Req() req) {
        return this.service.resetIdentifiantEtudiant(+id, req.user.departementId);
    }

    @Get('etudiants/disponibles')
    getEtudiantsDisponibles(@Req() req) {
        return this.service.getEtudiantsDisponibles(req.user.institutId);
    }

    @Patch('etudiants/:id/assigner')
    assignerEtudiant(@Param('id') id: string, @Req() req) {
        return this.service.assignerEtudiant(+id, req.user.departementId, req.user.institutId);
    }

    @Post('emploi')
    createCreneau(@Body() dto: any, @Req() req) {
        return this.service.createCreneau(dto, req.user.departementId, req.user.institutId);
    }

    @Put('emploi/:id')
    updateCreneau(@Param('id') id: string, @Body() dto: any, @Req() req) {
        return this.service.updateCreneau(+id, dto, req.user.departementId);
    }

    @Delete('emploi/:id')
    deleteCreneau(@Param('id') id: string, @Req() req) {
        return this.service.deleteCreneau(+id, req.user.departementId);
    }

    @Post('emploi/bulk')
    importCsvEmploi(@Body() body: { items: any[] }, @Req() req) {
        return this.service.importCsvEmploi(body.items, req.user.departementId, req.user.institutId);
    }

    @Get('contacts')
    getContacts(@Req() req) {
        return this.service.getContacts(req.user.departementId, req.user.institutId);
    }

    @Get('profil')
    getProfil(@Req() req) {
        return this.service.getProfil(req.user.userId);
    }

    @Put('profil')
    updateProfil(@Body() dto: any, @Req() req) {
        return this.service.updateProfil(req.user.userId, dto);
    }

    @Put('mot-de-passe')
    changerMotDePasse(@Body() body: { ancien: string; nouveau: string }, @Req() req) {
        return this.service.changerMotDePasse(req.user.userId, body.ancien, body.nouveau);
    }
}