import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Classe } from './classe.entity';
import { Etudiant } from '../etudiants/etudiant.entity';
import { Emploi } from '../emploi/emploi.entity';
import { ClasseService } from './classe.service';
import { ClasseController } from './classe.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Classe, Etudiant, Emploi])],
  providers: [ClasseService],
  controllers: [ClasseController],
})
export class ClasseModule { }