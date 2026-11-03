import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StreamController } from './stream.controller';
import { StreamService } from './stream.service';
import { Camera } from '../cameras/camera.entity'; // ★ adapter le chemin si besoin

@Module({
  imports: [TypeOrmModule.forFeature([Camera])],
  controllers: [StreamController],
  providers: [StreamService],
})
export class StreamModule { }