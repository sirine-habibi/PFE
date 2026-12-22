import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DepartementService } from './departement.service';
import { DepartementController } from './departement.controller';
import { Departement } from './departement.entity';
import { Institut } from '../instituts/institut.entity'; // Ajuste si nécessaire
import { User } from '../users/users.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Departement, Institut, User])], // ⚠️ Assurez-vous que le chemin vers User est correct
  controllers: [DepartementController],
  providers: [DepartementService],
})
export class DepartementModule { }