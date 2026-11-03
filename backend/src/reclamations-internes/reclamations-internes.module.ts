import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReclamationInterne } from './reclamation-interne.entity';
import { ReclamationsInternesService } from './reclamations-internes.service';
import { ReclamationsInternesGateway } from './reclamations-internes.gateway';
import { ReclamationsModule } from '../reclamations/reclamations.module';
import { ReclamationsInternesController } from './reclamations-internes.controller';
import { User } from '../users/users.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature([ReclamationInterne, User]),
        ReclamationsModule,
    ],
    controllers: [ReclamationsInternesController],
    providers: [ReclamationsInternesService, ReclamationsInternesGateway],
    exports: [ReclamationsInternesService],
})
export class ReclamationsInternesModule { }