import { JwtModule } from '@nestjs/jwt';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AnnotationIA } from './annotation-ia.entity';
import { DetectionPosture } from './detection-posture.entity';
import { Etudiant } from '../etudiants/etudiant.entity';
import { Emploi } from '../emploi/emploi.entity';

import { AnnotationsIAService } from './annotations-ia.service';
import { AnnotationsIAController } from './annotations-ia.controller';

import { AiDeviceAuthModule } from '../ai-device-auth/ai-device-auth.module';
import { Salle } from '../salles/salle.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            AnnotationIA,
            DetectionPosture,
            Etudiant,
            Emploi,
            Salle,
        ]),
        JwtModule.register({}),
        AiDeviceAuthModule,
    ],
    controllers: [AnnotationsIAController],
    providers: [AnnotationsIAService],
})
export class AnnotationsIAModule { }