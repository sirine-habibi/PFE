
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';

import { Salle } from '../salles/salle.entity';
import { Emploi } from '../emploi/emploi.entity';
import { Etudiant } from '../etudiants/etudiant.entity';

import { AiDeviceAuthService } from './ai-device-auth.service';
import { AiDeviceAuthController } from './ai-device-auth.controller';
import { AiDeviceAuthGuard } from './ai-device-auth.guard';
import { Camera } from '../cameras/camera.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            Salle,
            Emploi,
            Etudiant,
            Camera,
        ]),
        JwtModule.register({}),
    ],
    controllers: [AiDeviceAuthController],
    providers: [
        AiDeviceAuthService,
        AiDeviceAuthGuard,
    ],
    exports: [
        AiDeviceAuthService,
        AiDeviceAuthGuard,
        JwtModule,
    ],
})
export class AiDeviceAuthModule { }
