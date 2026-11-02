import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Emploi } from './emploi.entity';
import { EmploiService } from './emploi.service';
import { EmploiController } from './emploi.controller';
import { User } from '../users/users.entity';
import { Salle } from '../salles/salle.entity'; 
import {Classe } from '../classes/classe.entity';

@Module({
  imports: [
  TypeOrmModule.forFeature([
    Emploi,
    User,
    Salle,
    Classe ,
  ]),
],
  controllers: [EmploiController],
  providers: [EmploiService],
  exports: [TypeOrmModule, EmploiService],
})
export class EmploiModule {}