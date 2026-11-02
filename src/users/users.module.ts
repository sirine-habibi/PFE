import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './users.entity';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { Emploi } from '../emploi/emploi.entity';

@Module({
  imports: [TypeOrmModule.forFeature([User, Emploi])],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [TypeOrmModule, UsersService],

})

export class UsersModule { }