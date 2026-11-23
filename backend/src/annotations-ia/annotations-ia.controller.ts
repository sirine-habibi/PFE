import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';

import { Request } from 'express';
import { AnnotationsIAService } from './annotations-ia.service';
import { EtatAttention } from './annotation-ia.entity';
import { AiDeviceAuthGuard } from '../ai-device-auth/ai-device-auth.guard';

interface AiDeviceRequest extends Request {
  aiDevice: {
    salleId: number;
    institutId: number;
    aiDeviceId: string;
  };
}

interface AnnotationBody {
  etudiantId: number;
  emploiId: number;
  salleId: number;
  etatAttention: EtatAttention;
  emotion?: string;
  engagement?: string;
}

interface DetectionPostureBody {
  etudiantId: number;
  emploiId: number;
  salleId: number;
  classePosture: string;
  confiance: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

@Controller('ai-device/annotations')
@UseGuards(AiDeviceAuthGuard)
export class AnnotationsIAController {
  constructor(
    private readonly annotationsService: AnnotationsIAService,
  ) { }

  @Post()
  async enregistrer(
    @Req() req: AiDeviceRequest,
    @Body() body: AnnotationBody,
  ) {
    if (
      !Number.isInteger(body.etudiantId) ||
      !Number.isInteger(body.emploiId) ||
      !Number.isInteger(body.salleId) ||
      !Object.values(EtatAttention).includes(body.etatAttention)
    ) {
      throw new BadRequestException('Données d’annotation invalides.');
    }

    return this.annotationsService.enregistrer(
      body.etudiantId,
      body.emploiId,
      body.salleId,
      req.aiDevice.institutId,
      body.etatAttention,
      body.emotion,
      body.engagement,
    );
  }

  @Post('postures')
  async enregistrerPosture(
    @Req() req: AiDeviceRequest,
    @Body() body: DetectionPostureBody,
  ) {
    const valeursNumeriques = [
      body.confiance,
      body.x1,
      body.y1,
      body.x2,
      body.y2,
    ];

    if (
      !Number.isInteger(body.etudiantId) ||
      !Number.isInteger(body.emploiId) ||
      !Number.isInteger(body.salleId) ||
      typeof body.classePosture !== 'string' ||
      valeursNumeriques.some(
        valeur => typeof valeur !== 'number' || !Number.isFinite(valeur),
      )
    ) {
      throw new BadRequestException('Données de posture invalides.');
    }

    return this.annotationsService.enregistrerPosture(
      body.etudiantId,
      body.emploiId,
      body.salleId,
      req.aiDevice.institutId,
      body.classePosture,
      body.confiance,
      body.x1,
      body.y1,
      body.x2,
      body.y2,
    );
  }
}