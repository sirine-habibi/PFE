import {
    Controller,
    Post,
    Body,
    Req,
    UseGuards,
    BadRequestException,
} from '@nestjs/common';

import { Request } from 'express';
import { PresencesService } from './presences.service';
import { AiDeviceAuthGuard } from '../ai-device-auth/ai-device-auth.guard';

interface AiDeviceRequest extends Request {
    aiDevice: {
        salleId: number;
        institutId: number;
        aiDeviceId: string;
    };
}

interface PresenceBody {
    etudiantId: number;
    emploiId: number;
    salleId: number;
}

@Controller('ai-device/presences')
@UseGuards(AiDeviceAuthGuard)
export class PresencesController {
    constructor(
        private readonly presencesService: PresencesService,
    ) { }

    @Post()
    async enregistrer(
        @Req() req: AiDeviceRequest,
        @Body() body: PresenceBody,
    ) {
        if (
            !Number.isInteger(body.etudiantId) ||
            !Number.isInteger(body.emploiId) ||
            !Number.isInteger(body.salleId)
        ) {
            throw new BadRequestException(
                'Données de présence invalides.',
            );
        }

        // La salle doit appartenir à l'institut du token : vérifié dans le service
        // (salle de l'institut, séance dans cette salle, étudiant de la classe).
        return this.presencesService.enregistrerPresenceIA(
            body.etudiantId,
            body.emploiId,
            body.salleId,
            req.aiDevice.institutId,
        );
    }
}