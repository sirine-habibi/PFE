import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Salle } from '../salles/salle.entity';
import { Classe } from '../classes/classe.entity';
import { User } from '../users/users.entity';
import { Etudiant } from '../etudiants/etudiant.entity';
import { Emploi } from '../emploi/emploi.entity';
import { ResponsableService } from './responsable.service';
import { UsersModule } from '../users/users.module';
import { ResponsableController } from './responsable.controller';
import { EtudiantModule } from '../etudiants/etudiant.module';
import { EmploiModule } from '../emploi/emploi.module';

@Module({
    imports: [TypeOrmModule.forFeature([Salle, Classe, User, Etudiant, Emploi]), UsersModule, EtudiantModule, EmploiModule],
    controllers: [ResponsableController],
    providers: [ResponsableService],
})
export class ResponsableModule { }