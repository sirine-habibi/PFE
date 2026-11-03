import {
    WebSocketGateway,
    WebSocketServer,
} from '@nestjs/websockets';
import { Server } from 'socket.io';
import { Logger } from '@nestjs/common';

@WebSocketGateway({
    cors: {
        origin: '*', // ⚠️ À restreindre en production (ex: 'http://localhost:3001')
    },
})
export class CameraGateway {
    private readonly logger = new Logger(CameraGateway.name);

    @WebSocketServer()
    server!: Server;

    notifyCameraDown(data: { id: number; nom: string; salle: string | null; ancienEtat: string }) {
        this.logger.warn(`Émission WebSocket : camera-panne → ${data.nom}`);
        this.server.emit('camera-panne', {
            ...data,
            message: `⚠️ La caméra "${data.nom}" est tombée en panne !`,
            timestamp: new Date(),
        });
    }

    notifyCameraUp(data: { id: number; nom: string; etat: string }) {
        this.logger.log(`Émission WebSocket : camera-retablie → ${data.nom}`);
        this.server.emit('camera-retablie', {
            ...data,
            message: `✅ La caméra "${data.nom}" est de nouveau en ligne.`,
            timestamp: new Date(),
        });
    }
}