import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DepartementService } from './departement.service';
import { DepartementController } from './departement.controller';
import { Departement } from './departement.entity';
import { Institut } from '../instituts/institut.entity'; // Ajuste si nécessaire

@Module({
  imports: [TypeOrmModule.forFeature([Departement, Institut])],
  controllers: [DepartementController],
  providers: [DepartementService],
})
export class DepartementModule {}