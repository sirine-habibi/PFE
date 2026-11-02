import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { LectureCapteur } from './entities/lecture-capteur.entity';
import { Device } from './entities/device.entity';
import { SeuilCapteur } from './entities/seuil-capteur.entity';
import { AlerteCapteur } from './entities/alerte-capteur.entity';
import { Salle } from '../salles/salle.entity';
import { Institut } from '../instituts/institut.entity';
import { CapteursService } from './capteurs.service';
import { DevicesService } from './devices.service';
import { SeuilsService } from './seuils.service';
import { AlertesService } from './alertes.service';
import { CapteursController } from './capteurs.controller';
import { SuperAdminDevicesController } from './superadmin-devices.controller';
import { SuperAdminSeuilsController } from './superadmin-seuils.controller';
import { CapteursGateway } from './capteurs.gateway';
import { EtudiantModule } from '../etudiants/etudiant.module';
import { Firmware } from './entities/firmware.entity';
import { OtaService } from './ota.service';
import { FirmwareService } from './firmware.service';
import { SuperAdminOtaController } from './superadmin-ota.controller';

@Module({
    imports: [
        TypeOrmModule.forFeature([LectureCapteur, Device, SeuilCapteur, AlerteCapteur, Salle, Institut, Firmware]),
        JwtModule.register({ secret: 'smartclass_secret_jwt_2025' }),
        ScheduleModule.forRoot(),      // ← retire si déjà présent dans AppModule
        EtudiantModule,
    ],
    controllers: [CapteursController, SuperAdminDevicesController, SuperAdminSeuilsController, SuperAdminOtaController],
    providers: [CapteursService, DevicesService, SeuilsService, AlertesService, CapteursGateway, OtaService, FirmwareService,],
    exports: [CapteursService, DevicesService, SeuilsService, AlertesService],
})
export class CapteursModule { }