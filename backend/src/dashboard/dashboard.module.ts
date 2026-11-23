import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { User } from '../users/users.entity';
import { Salle } from '../salles/salle.entity';
import { Camera } from '../cameras/camera.entity';
import { Classe } from '../classes/classe.entity';
import { Departement } from '../departements/departement.entity';
import { Etudiant } from '../etudiants/etudiant.entity';
import { MessageModule } from '../messages/message.module';
import { Emploi } from '../emploi/emploi.entity';
import { AnnotationIA } from '../annotations-ia/annotation-ia.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Salle, Camera, Classe, Departement, Etudiant, Emploi, AnnotationIA]),
    MessageModule,
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule { }