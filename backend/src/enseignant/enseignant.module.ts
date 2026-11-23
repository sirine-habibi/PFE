
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Emploi } from '../emploi/emploi.entity';
import { Etudiant } from '../etudiants/etudiant.entity';

import { LectureCapteur } from '../capteurs/entities/lecture-capteur.entity';
import { AlerteCapteur } from '../capteurs/entities/alerte-capteur.entity';
import { SeuilCapteur } from '../capteurs/entities/seuil-capteur.entity';

import { AnnotationIA } from '../annotations-ia/annotation-ia.entity';
import { DetectionPosture } from '../annotations-ia/detection-posture.entity';

import { EnseignantController } from './enseignant.controller';
import { EnseignantService } from './enseignant.service';
import { DashboardService } from './dashboard.service';
import { HistoriqueService } from './historique.service';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            Emploi,
            Etudiant,
            LectureCapteur,
            AlerteCapteur,
            SeuilCapteur,
            AnnotationIA,
            DetectionPosture,
        ]),
    ],
    controllers: [EnseignantController],
    providers: [
        EnseignantService,
        DashboardService,
        HistoriqueService,
    ],
})
export class EnseignantModule { }
