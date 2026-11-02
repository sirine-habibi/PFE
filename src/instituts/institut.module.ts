import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MulterModule } from '@nestjs/platform-express';
import { InstitutController } from './institut.controller';
import { InstitutService } from './institut.service';
import { Institut } from './institut.entity';
import { User } from '../users/users.entity';
import { Salle } from '../salles/salle.entity';
import { Departement } from '../departements/departement.entity';
import { Etudiant } from '../etudiants/etudiant.entity';
@Module({
  imports: [
    TypeOrmModule.forFeature([Institut, User, Salle, Departement, Etudiant]),
    MulterModule.register({ dest: './uploads/logos' }),
  ],
  controllers: [InstitutController],
  providers: [InstitutService],
})
export class InstitutModule {}