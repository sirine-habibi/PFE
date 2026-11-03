import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MulterModule } from '@nestjs/platform-express';
import { Etudiant } from './etudiant.entity';
import { EtudiantService } from './etudiant.service';
import { EtudiantController } from './etudiant.controller';
import { NotificationsGateway } from './notifications.gateway';
import { Departement } from '../departements/departement.entity';
import { Classe } from '../classes/classe.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Etudiant, Departement, Classe]),
    MulterModule.register({ dest: './uploads' }),
  ],
  providers: [EtudiantService, NotificationsGateway],
  controllers: [EtudiantController],
  exports: [NotificationsGateway, EtudiantService],
})
export class EtudiantModule { }