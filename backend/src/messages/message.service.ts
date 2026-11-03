import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Message } from './message.entity';
import { User } from '../users/users.entity';

@Injectable()
export class MessageService {
  constructor(
    @InjectRepository(Message)
    private messageRepo: Repository<Message>,

    @InjectRepository(User)
    private userRepo: Repository<User>,
  ) { }

  // ============================================================
  // ENREGISTRER UN MESSAGE + RÉCUPÉRER LES INFOS DU SENDER
  // ============================================================

  async saveMessage(
    senderId: number,
    receiverId: number,
    contenu: string,
  ) {
    // 1. Sauvegarder le message
    const msg = this.messageRepo.create({
      senderId,
      receiverId,
      contenu,
    });

    const savedMessage = await this.messageRepo.save(msg);

    // 2. Récupérer l'utilisateur qui a envoyé le message
    const sender = await this.userRepo.findOne({
      where: { id: senderId },
    });

    // 3. Si l'utilisateur n'existe pas
    if (!sender) {
      return {
        ...savedMessage,
        senderName: 'Utilisateur',
        senderAvatar: null,
      };
    }

    // 4. Retourner le message avec les informations du sender
    return {
      ...savedMessage,

      // Nom complet
      senderName: `${sender.prenom} ${sender.nom}`.trim(),

      // Informations séparées si besoin plus tard
      senderPrenom: sender.prenom,
      senderNom: sender.nom,

      // Pour l'instant ton User n'a pas de photo/avatar
      senderAvatar: null,

      // Informations supplémentaires utiles
      senderRole: sender.role,
    };
  }

  // ============================================================
  // CONVERSATION
  // ============================================================

  async getConversation(userId1: number, userId2: number) {
    return this.messageRepo
      .createQueryBuilder('m')
      .where(
        '(m.senderId = :u1 AND m.receiverId = :u2) OR ' +
        '(m.senderId = :u2 AND m.receiverId = :u1)',
        {
          u1: userId1,
          u2: userId2,
        },
      )
      .orderBy('m.createdAt', 'ASC')
      .getMany();
  }

  // ============================================================
  // MARQUER COMME LU
  // ============================================================

  async markAsRead(senderId: number, receiverId: number) {
    await this.messageRepo
      .createQueryBuilder()
      .update(Message)
      .set({ lu: true })
      .where(
        'senderId = :senderId AND receiverId = :receiverId AND lu = false',
        {
          senderId,
          receiverId,
        },
      )
      .execute();
  }

  // ============================================================
  // NOMBRE DE MESSAGES NON LUS
  // ============================================================

  async getUnreadCount(receiverId: number, senderId: number) {
    return this.messageRepo.count({
      where: {
        receiverId,
        senderId,
        lu: false,
      },
    });
  }
}