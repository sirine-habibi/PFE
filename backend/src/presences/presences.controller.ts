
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

        if (body.salleId !== req.aiDevice.salleId) {
            throw new BadRequestException(
                'Cette caméra ne peut pas enregistrer une présence dans cette salle.',
            );
        }

        return this.presencesService.enregistrerPresenceIA(
            body.etudiantId,
            body.emploiId,
            body.salleId,
            req.aiDevice.institutId,
        );
    }
}
