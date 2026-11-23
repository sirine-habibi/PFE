import {
    Injectable,
    NotFoundException,
    ForbiddenException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AnnotationIA, EtatAttention } from './annotation-ia.entity';
import { DetectionPosture } from './detection-posture.entity';
import { Etudiant } from '../etudiants/etudiant.entity';
import { Emploi } from '../emploi/emploi.entity';
import { Salle } from '../salles/salle.entity';

@Injectable()
export class AnnotationsIAService {
    constructor(
        @InjectRepository(AnnotationIA)
        private readonly annotationRepository: Repository<AnnotationIA>,

        @InjectRepository(DetectionPosture)
        private readonly detectionPostureRepository: Repository<DetectionPosture>,

        @InjectRepository(Etudiant)
        private readonly etudiantRepository: Repository<Etudiant>,

        @InjectRepository(Emploi)
        private readonly emploiRepository: Repository<Emploi>,

        @InjectRepository(Salle)
        private readonly salleRepository: Repository<Salle>,
    ) { }

    private async verifierContexte(
        etudiantId: number,
        emploiId: number,
        salleId: number,
        institutId: number,
    ) {
        const salle = await this.salleRepository.findOne({
            where: {
                id: salleId,
                institutId,
                isActive: true,
            },
        });

        if (!salle) {
            throw new ForbiddenException(
                'Cette salle est introuvable ou n’appartient pas à votre institut.',
            );
        }

        const emploi = await this.emploiRepository.findOne({
            where: { id: emploiId },
            relations: ['salle'],
        });

        if (!emploi) {
            throw new NotFoundException('Séance introuvable.');
        }

        if (!emploi.salle || emploi.salle.id !== salleId) {
            throw new ForbiddenException(
                'Cette séance ne correspond pas à la salle de la caméra.',
            );
        }

        if (emploi.institutId !== institutId) {
            throw new ForbiddenException(
                'Cette séance ne correspond pas à votre institut.',
            );
        }

        const etudiant = await this.etudiantRepository.findOne({
            where: { id: etudiantId },
        });

        if (!etudiant) {
            throw new NotFoundException('Étudiant introuvable.');
        }

        if (
            emploi.classeId == null ||
            etudiant.classeId !== emploi.classeId
        ) {
            throw new ForbiddenException(
                'Cet étudiant ne fait pas partie de la classe de cette séance.',
            );
        }

        if (etudiant.institutId !== institutId) {
            throw new ForbiddenException(
                'Cet étudiant ne correspond pas à votre institut.',
            );
        }
    }

    async enregistrer(
        etudiantId: number,
        emploiId: number,
        salleId: number,
        institutId: number,
        etatAttention: EtatAttention,
        emotion?: string,
        engagement?: string,
    ) {
        await this.verifierContexte(
            etudiantId,
            emploiId,
            salleId,
            institutId,
        );

        const annotation = this.annotationRepository.create({
            etudiantId,
            emploiId,
            etatAttention,
            emotion: emotion ?? null,
            engagement: engagement ?? null,
        });

        return this.annotationRepository.save(annotation);
    }

    async enregistrerPosture(
        etudiantId: number,
        emploiId: number,
        salleId: number,
        institutId: number,
        classePosture: string,
        confiance: number,
        x1: number,
        y1: number,
        x2: number,
        y2: number,
    ) {
        await this.verifierContexte(
            etudiantId,
            emploiId,
            salleId,
            institutId,
        );

        const posturesAutorisees = ['hand-raising', 'read', 'write'];

        if (!posturesAutorisees.includes(classePosture)) {
            throw new ForbiddenException('Classe de posture non reconnue.');
        }

        const detection = this.detectionPostureRepository.create({
            etudiantId,
            emploiId,
            classePosture,
            confiance,
            x1,
            y1,
            x2,
            y2,
        });

        return this.detectionPostureRepository.save(detection);
    }
}