import { Controller, ForbiddenException, Get, Param, ParseIntPipe, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { EnseignantService } from './enseignant.service';
import { DashboardService } from './dashboard.service';
import { HistoriqueService } from './historique.service';

@Controller('enseignant')
@UseGuards(JwtAuthGuard)
export class EnseignantController {
    constructor(
        private readonly service: EnseignantService,
        private readonly dashboardService: DashboardService,
        private readonly historiqueService: HistoriqueService,
    ) { }

    // L'identité vient toujours du token, jamais du client
    private enseignantId(req: any): number {
        if (req.user?.role !== 'enseignant') {
            throw new ForbiddenException('Accès réservé aux enseignants');
        }
        return req.user.userId;
    }

    @Get('emploi')
    emploi(@Req() req: any) {
        return this.service.getEmploi(this.enseignantId(req));
    }

    @Get('classes')
    classes(@Req() req: any) {
        return this.service.getClasses(this.enseignantId(req));
    }

    @Get('classes/:id/etudiants')
    etudiants(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
        return this.service.getEtudiants(this.enseignantId(req), id);
    }
    @Get('classes/:classeId/etudiants/:etudiantId/seances/:emploiId/detections')
    historiqueEtudiant(
        @Req() req: any,
        @Param('classeId', ParseIntPipe) classeId: number,
        @Param('etudiantId', ParseIntPipe) etudiantId: number,
        @Param('emploiId', ParseIntPipe) emploiId: number,
    ) {
        return this.service.getHistoriqueEtudiant(
            this.enseignantId(req),
            classeId,
            etudiantId,
            emploiId,
        );
    }

    @Get('seance-active')
    seanceActive(@Req() req: any) {
        return this.service.getSeanceActive(
            this.enseignantId(req),
        );
    }

    @Get('dashboard')
    dashboard(@Req() req: any) {
        return this.dashboardService.getDashboard(this.enseignantId(req));
    }

    @Get('historique')
    historique(
        @Req() req: any,
        @Query('jours') jours?: string,
        @Query('classeId') classeId?: string,
    ) {
        return this.historiqueService.getHistorique(
            this.enseignantId(req),
            jours ? parseInt(jours, 10) : 30,
            classeId ? parseInt(classeId, 10) : undefined,
        );
    }
}