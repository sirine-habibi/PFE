import { Controller, Get, Param, ParseIntPipe, Post, Body } from '@nestjs/common';
import { MessageService } from './message.service';

@Controller('messages')
export class MessageController {
  constructor(private readonly messageService: MessageService) { }

  @Get('conversation/:userId1/:userId2')
  async getConversation(
    @Param('userId1', ParseIntPipe) userId1: number,
    @Param('userId2', ParseIntPipe) userId2: number,
  ) {
    return this.messageService.getConversation(userId1, userId2);
  }

  @Post('read/:senderId/:receiverId')
  async markAsRead(
    @Param('senderId', ParseIntPipe) senderId: number,
    @Param('receiverId', ParseIntPipe) receiverId: number,
  ) {
    return this.messageService.markAsRead(senderId, receiverId);
  }


}