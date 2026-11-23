
import {
    Controller,
    Get,
    Req,
    UseGuards,
    ForbiddenException,
    Param,
    ParseIntPipe,
} from '@nestjs/common';

import { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PresencesService } from './presences.service';

interface AuthRequest extends Request {
    user: {
        userId: number;
        role: string;
        institutId: number;
        departementId?: number;
    };
}

@Controller('presences')
@UseGuards(JwtAuthGuard)
export class PresencesEnseignantController {
    constructor(
        private readonly presencesService: PresencesService,
    ) { }

    @Get()
    async getPresences(@Req() req: AuthRequest) {
        const {
            userId,
            role,
            institutId,
            departementId,
        } = req.user;

        if (!['enseignant', 'responsable', 'admin'].includes(role)) {
            throw new ForbiddenException('Accès refusé.');
        }

        return this.presencesService.getPresencesPourUtilisateur(
            userId,
            institutId,
            role,
            departementId,
        );
    }

    @Get('etudiant/:etudiantId/seance/:emploiId')
    async getHistorique(
        @Req() req: AuthRequest,
        @Param('etudiantId', ParseIntPipe) etudiantId: number,
        @Param('emploiId', ParseIntPipe) emploiId: number,
    ) {
        const {
            userId,
            role,
            institutId,
            departementId,
        } = req.user;

        return this.presencesService.getHistoriqueEtudiantPourSeance(
            etudiantId,
            emploiId,
            userId,
            institutId,
            role,
            departementId,
        );
    }

    @Get('seances')
    async getSeances(@Req() req: AuthRequest) {
        const { userId, role, institutId } = req.user;

        if (role !== 'enseignant') {
            throw new ForbiddenException(
                'Accès réservé aux enseignants.',
            );
        }

        return this.presencesService.getSeancesPourEnseignant(
            userId,
            institutId,
        );
    }
}
