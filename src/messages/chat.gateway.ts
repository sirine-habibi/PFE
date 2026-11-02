import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';

import { Server, Socket } from 'socket.io';
import { MessageService } from './message.service';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class ChatGateway
  implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  // userId → socketId
  private onlineUsers = new Map<number, string>();

  constructor(
    private readonly messageService: MessageService,
  ) { }

  // ============================================================
  // CONNEXION
  // ============================================================

  handleConnection(client: Socket) {
    console.log(`🔌 Socket connecté : ${client.id}`);
  }

  // ============================================================
  // DÉCONNEXION
  // ============================================================

  handleDisconnect(client: Socket) {
    for (const [userId, socketId] of this.onlineUsers.entries()) {
      if (socketId === client.id) {
        this.onlineUsers.delete(userId);

        this.server.emit('user_offline', {
          userId,
        });

        console.log(`🔴 User ${userId} déconnecté`);

        break;
      }
    }
  }

  // ============================================================
  // USER ONLINE
  // ============================================================

  @SubscribeMessage('user_online')
  handleUserOnline(
    @MessageBody()
    data: {
      userId: number;
      institutId?: number;
    },

    @ConnectedSocket()
    client: Socket,
  ) {
    console.log(
      '🟢 USER ONLINE reçu:',
      data.userId,
      '| socket:',
      client.id,
    );

    // Enregistrer le socket de l'utilisateur
    this.onlineUsers.set(data.userId, client.id);

    // Rejoindre la room de l'institut
    if (data.institutId) {
      client.join(`institut_${data.institutId}`);

      console.log(
        `Socket ${client.id} a rejoint institut_${data.institutId}`,
      );
    }

    // Informer tous les utilisateurs
    this.server.emit('user_online', {
      userId: data.userId,
    });

    // Envoyer la liste des utilisateurs connectés
    const onlineList = Array.from(
      this.onlineUsers.keys(),
    );

    client.emit('online_list', {
      users: onlineList,
    });

    console.log(
      `🟢 User ${data.userId} est maintenant en ligne`,
    );
  }

  // ============================================================
  // ENVOI D'UN MESSAGE
  // ============================================================

  @SubscribeMessage('send_message')
  async handleMessage(
    @MessageBody()
    data: {
      senderId: number;
      receiverId: number;
      contenu: string;
    },

    @ConnectedSocket()
    client: Socket,
  ) {
    console.log('📩 MESSAGE REÇU:', data);

    try {
      // --------------------------------------------------------
      // 1. Vérification
      // --------------------------------------------------------

      if (
        !data.senderId ||
        !data.receiverId ||
        !data.contenu?.trim()
      ) {
        console.log('⚠️ Données message invalides');

        return;
      }

      // --------------------------------------------------------
      // 2. Sauvegarder le message
      // --------------------------------------------------------

      const msg = await this.messageService.saveMessage(
        data.senderId,
        data.receiverId,
        data.contenu.trim(),
      );

      console.log(
        '✅ MESSAGE SAUVEGARDÉ:',
        msg,
      );

      // --------------------------------------------------------
      // 3. Chercher le socket du destinataire
      // --------------------------------------------------------

      const receiverSocket =
        this.onlineUsers.get(data.receiverId);

      console.log(
        '🔎 Recherche socket pour receiverId:',
        data.receiverId,
        '→ trouvé:',
        receiverSocket,
      );

      // --------------------------------------------------------
      // 4. Envoyer le message au destinataire
      // --------------------------------------------------------

      if (receiverSocket) {
        this.server
          .to(receiverSocket)
          .emit('receive_message', msg);

        console.log(
          '📤 Message envoyé au destinataire',
          data.receiverId,
        );
      } else {
        console.log(
          '⚠️ Destinataire non connecté',
        );
      }

      // --------------------------------------------------------
      // 5. Confirmer à l'expéditeur
      // --------------------------------------------------------

      client.emit('message_sent', msg);

      console.log(
        '✅ Confirmation envoyée à l’expéditeur',
      );

    } catch (err) {
      console.error(
        '❌ ERREUR lors de la sauvegarde/envoi du message:',
        err,
      );
    }
  }

  // ============================================================
  // VÉRIFIER SI UN USER EST ONLINE
  // ============================================================

  isOnline(userId: number): boolean {
    return this.onlineUsers.has(userId);
  }

  // ============================================================
  // LISTE DES USERS ONLINE
  // ============================================================

  getOnlineUsers(): number[] {
    return Array.from(
      this.onlineUsers.keys(),
    );
  }
}