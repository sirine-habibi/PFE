import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { Reclamation } from './reclamation.entity';

@WebSocketGateway({ cors: { origin: '*' } })
export class ReclamationsGateway {
  @WebSocketServer()
  server !: Server;

  notifySuperAdmin(reclamation: Reclamation) {
    this.server.emit('nouvelle_reclamation', reclamation);
  }

  notifyAdmin(reclamation: Reclamation) {
    this.server.emit(`reclamation_maj_${reclamation.adminId}`, reclamation);
  }
}