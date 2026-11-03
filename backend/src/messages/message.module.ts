import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Message } from './message.entity';
import { MessageService } from './message.service';
import { MessageController } from './message.controller';
import { ChatGateway } from './chat.gateway';
import { User } from '../users/users.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Message, User])],
  providers: [MessageService, ChatGateway],
  controllers: [MessageController],
  exports: [ChatGateway],
})
export class MessageModule { }