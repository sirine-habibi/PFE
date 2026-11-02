import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Salle } from './salle.entity';
import { SallesService } from './salles.service';
import { SallesController } from './salles.controller';
import { Camera } from '../cameras/camera.entity'; // Importez l'entité Camera
import { CapteursModule } from '../capteurs/capteurs.module';

@Module({
  imports: [TypeOrmModule.forFeature([Salle, Camera]), CapteursModule],
  controllers: [SallesController],
  providers: [SallesService],
  exports: [TypeOrmModule, SallesService],
})
export class SallesModule { }