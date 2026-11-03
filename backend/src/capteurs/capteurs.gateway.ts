import {
    WebSocketGateway, WebSocketServer, OnGatewayConnection, OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

interface SensorUpdatePayload {
    deviceId: string;
    salleId: number | null;
    institutId: number | null;
    capteur: string;
    valeur: number;
    timestamp: Date;
}

const SUPERADMIN_ROOM = 'superadmin';

@WebSocketGateway({
    cors: { origin: process.env.FRONTEND_URL || 'http://localhost:3001' },
    namespace: '/capteurs',
})
export class CapteursGateway implements OnGatewayConnection, OnGatewayDisconnect {
    private readonly logger = new Logger(CapteursGateway.name);

    @WebSocketServer()
    server!: Server;

    constructor(private readonly jwtService: JwtService) { }

    handleConnection(client: Socket) {
        try {
            const token = client.handshake.auth?.token as string;
            if (!token) throw new Error('Token manquant');
            const payload = this.jwtService.verify(token);

            if (payload.role === 'super_admin') client.join(SUPERADMIN_ROOM);
            else if (payload.institutId) client.join(`institut_${payload.institutId}`);

            this.logger.log(`Client connecté [${client.id}] role=${payload.role} institut=${payload.institutId ?? '-'}`);
        } catch (err) {
            this.logger.warn(`Connexion refusée [${client.id}] : ${(err as Error).message}`);
            client.disconnect(true);
        }
    }

    emitToSuperAdmin(event: string, payload: unknown) {
        this.server.to(SUPERADMIN_ROOM).emit(event, payload);
    }

    handleDisconnect(client: Socket) {
        this.logger.log(`Client déconnecté [${client.id}]`);
    }



    // Le super admin reçoit TOUT ; les admins uniquement leur institut
    emitSensorUpdate(payload: SensorUpdatePayload) {
        if (payload.institutId) {
            this.server.to(`institut_${payload.institutId}`).to(SUPERADMIN_ROOM).emit('capteur:update', payload);
        } else {
            this.server.to(SUPERADMIN_ROOM).emit('capteur:update', payload);
        }
    }

    emitDeviceStatus(deviceId: string, status: string, salleId: number | null, institutId: number | null) {
        const data = { deviceId, status, salleId };
        if (institutId) {
            this.server.to(`institut_${institutId}`).to(SUPERADMIN_ROOM).emit('device:status', data);
        } else {
            this.server.to(SUPERADMIN_ROOM).emit('device:status', data);
        }
    }

    emitAck(deviceId: string, message: string, institutId: number | null) {
        const data = { deviceId, message };
        if (institutId) {
            this.server.to(`institut_${institutId}`).to(SUPERADMIN_ROOM).emit('device:ack', data);
        } else {
            this.server.to(SUPERADMIN_ROOM).emit('device:ack', data);
        }
    }

    emitDeviceChanged(device: { deviceId: string; institutId: number | null;[key: string]: any }) {
        if (device.institutId) {
            this.server.to(`institut_${device.institutId}`).to(SUPERADMIN_ROOM).emit('device:changed', device);
        } else {
            this.server.to(SUPERADMIN_ROOM).emit('device:changed', device);
        }
    }
}