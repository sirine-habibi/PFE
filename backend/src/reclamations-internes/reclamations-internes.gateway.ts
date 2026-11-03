import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { ReclamationInterne } from './reclamation-interne.entity';

@WebSocketGateway({ cors: { origin: '*' } })
export class ReclamationsInternesGateway {
    @WebSocketServer()
    server!: Server;

    notifyAdmin(reclamation: ReclamationInterne) {
        this.server.emit(`reclamation_interne_${reclamation.adminId}`, reclamation);
    }

    notifyResponsable(reclamation: ReclamationInterne) {
        this.server.emit(`reclamation_interne_maj_${reclamation.responsableId}`, reclamation);
    }
}