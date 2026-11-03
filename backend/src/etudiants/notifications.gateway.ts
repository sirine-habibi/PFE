import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

export interface SeuilAlertPayload {
  institutId: number;
  salleId: number;
  salleNom: string;
  deviceId: string;
  capteurLabel: string;
  valeur: number;
  unit: string;
  seuilMin?: number | null;   // ★ ajouté
  seuilMax?: number | null;   // ★ ajouté
  alerteId?: number | null;   // ★ ajouté
}

@WebSocketGateway({
  cors: {
    origin: '*',
    credentials: true,
  },
  transports: ['websocket', 'polling'],
})
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  handleConnection(client: Socket) {
    console.log(`Client connecté: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`Client déconnecté: ${client.id}`);
  }

  notifyAdmin(etudiant: any, institutId: number) {
    this.server.to(`institut_${institutId}`).emit('nouvel_etudiant', {
      message: `${etudiant.nom} a complété son profil`,
      etudiant,
    });
  }

  // ★ Alerte de seuil dépassé sur un capteur IoT (seuils globaux du super admin)
  notifySeuilAlert(payload: SeuilAlertPayload) {
    const { seuilMin, seuilMax, valeur, unit } = payload;

    // Sens du dépassement + seuil concerné pour un message explicite
    let sens: 'haut' | 'bas' | null = null;
    let seuilDepasse: number | null = null;
    if (seuilMax != null && valeur > seuilMax) { sens = 'haut'; seuilDepasse = seuilMax; }
    else if (seuilMin != null && valeur < seuilMin) { sens = 'bas'; seuilDepasse = seuilMin; }

    const qualif = sens === 'haut' ? 'trop élevé(e)' : sens === 'bas' ? 'trop bas(se)' : 'anormal(e)';
    const detailSeuil = seuilDepasse != null
      ? ` (${sens === 'haut' ? 'max' : 'min'} ${seuilDepasse}${unit})`
      : '';

    this.server.to(`institut_${payload.institutId}`).emit('alerte_capteur', {
      message: `${payload.capteurLabel} ${qualif} dans "${payload.salleNom}" : ${valeur}${unit}${detailSeuil}`,
      alerteId: payload.alerteId ?? null,
      salleId: payload.salleId,
      salleNom: payload.salleNom,
      deviceId: payload.deviceId,
      capteur: payload.capteurLabel,
      valeur,
      unit,
      seuilMin: seuilMin ?? null,
      seuilMax: seuilMax ?? null,
      sens,                       // 'haut' | 'bas'
      timestamp: new Date(),
    });
  }
}