
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Presence } from './presence.entity';
import { Etudiant } from '../etudiants/etudiant.entity';
import { Emploi } from '../emploi/emploi.entity';
import { Salle } from '../salles/salle.entity';

import { PresencesService } from './presences.service';
import { PresencesController } from './presences.controller';

import { AiDeviceAuthModule } from '../ai-device-auth/ai-device-auth.module';
import { AuthModule } from '../auth/auth.module';
import { PresencesEnseignantController } from './presences-enseignant.controller';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            Presence,
            Etudiant,
            Emploi,
            Salle,
        ]),
        AiDeviceAuthModule,
        AuthModule,
    ],
    controllers: [
        PresencesController,
        PresencesEnseignantController,
    ],
    providers: [
        PresencesService,
    ],
    exports: [
        PresencesService,
    ],
})
export class PresencesModule { }
