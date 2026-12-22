import { Injectable, NotFoundException, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Etudiant } from './etudiant.entity';
import { Classe } from '../classes/classe.entity';
import { MailerService } from '@nestjs-modules/mailer';
import { NotificationsGateway } from './notifications.gateway';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class EtudiantService {
  constructor(
    @InjectRepository(Etudiant)
    private etudiantRepo: Repository<Etudiant>,
    @InjectRepository(Classe)
    private classeRepo: Repository<Classe>,
    private readonly mailerService: MailerService,
    private readonly notificationsGateway: NotificationsGateway,
  ) { }

  private generateIdentifiant(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let id = 'ETU-';
    for (let i = 0; i < 6; i++) {
      id += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return id;
  }

  // Vérifie que la classe existe et appartient bien à l'institut
  private async classeValide(classeId: number, institutId: number): Promise<Classe> {
    const classe = await this.classeRepo.findOne({ where: { id: classeId } });
    if (!classe || classe.institutId !== institutId) {
      throw new BadRequestException('Classe invalide pour cet institut.');
    }
    return classe;
  }

  async inviterEtudiant(
    nom: string,
    email: string,
    institutId: number,
    photo?: string,
    departementId?: number,
    classeId?: number,
  ) {
    console.log("📧 Tentative envoi email à:", email);
    const existing = await this.etudiantRepo.findOne({ where: { email } });
    if (existing) throw new UnauthorizedException('Cet email est déjà invité.');

    // La classe choisie fixe aussi le département si celui-ci n'est pas donné
    let deptId = departementId;
    if (classeId) {
      const classe = await this.classeValide(classeId, institutId);
      deptId = deptId ?? classe.departementId ?? undefined;
    }

    const identifiant = this.generateIdentifiant();
    const token = uuidv4();

    const etudiant = this.etudiantRepo.create({
      nom,
      email,
      identifiant,
      token,
      photo: photo || undefined,
      statut: 'invite',
      institutId,
      ...(deptId && { departementId: deptId }),
      ...(classeId && { classeId }),
    });

    await this.etudiantRepo.save(etudiant);

    // Envoi email
    try {
      await this.mailerService.sendMail({

        to: email,
        subject: 'Bienvenue sur SmartClass — Complétez votre profil',
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px;">
            <h3>Bonjour ${nom},</h3>
            <p>Vous avez été invité à rejoindre SmartClass.</p>
            <div style="background: #f4f4f4; padding: 15px; border-radius: 8px; margin: 15px 0;">
              <p><strong>Votre identifiant :</strong> ${identifiant}</p>
            </div>
            <p>Cliquez sur le lien ci-dessous pour compléter votre profil :</p>
            <a href="http://localhost:3001/complete-profile?token=${token}" 
               style="background: #00e5ff; color: #000; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-weight: bold;">
              Compléter mon profil
            </a>
          </div>
        `,
      });

    } catch (err) {
      console.error('Email non envoyé:', err);
    }

    return { message: 'Invitation envoyée avec succès.', identifiant };
  }

  async verifierToken(token: string, email: string, identifiant: string) {
    const etudiant = await this.etudiantRepo.findOne({ where: { token } });
    if (!etudiant) throw new NotFoundException('Lien invalide ou expiré.');
    if (etudiant.email !== email || etudiant.identifiant !== identifiant) {
      throw new UnauthorizedException('Email ou identifiant incorrect.');
    }
    return { valid: true, nom: etudiant.nom, email: etudiant.email };
  }

  async completerProfil(token: string, data: any, photoPath?: string) {
    const etudiant = await this.etudiantRepo.findOne({ where: { token } });
    if (!etudiant) throw new NotFoundException('Lien invalide.');


    etudiant.cin = data.cin;
    if (photoPath) etudiant.photo = photoPath;
    etudiant.statut = 'complet';

    await this.etudiantRepo.save(etudiant);

    // Notification temps réel
    this.notificationsGateway.notifyAdmin(etudiant, etudiant.institutId);

    return { message: 'Profil complété avec succès.' };
  }

  // Liste des étudiants avec leur classe.
  // Champs choisis explicitement : on ne renvoie jamais le token d'invitation ni l'identifiant.
  async findByInstitut(institutId: number) {
    return this.etudiantRepo.find({
      where: { institutId },
      relations: { classe: true },
      select: {
        id: true,
        nom: true,
        prenom: true,
        email: true,
        cin: true,
        photo: true,
        statut: true,
        institutId: true,
        departementId: true,
        classeId: true,
        createdAt: true,
        classe: { id: true, nom: true, niveau: true },
      },
      order: { createdAt: 'DESC' },
    });
  }

  async delete(id: number) {
    await this.etudiantRepo.delete(id);
    return { message: 'Étudiant supprimé.' };
  }

  async update(id: number, data: any) {
    const etudiant = await this.etudiantRepo.findOne({ where: { id } });
    if (!etudiant) throw new NotFoundException('Étudiant introuvable');

    etudiant.nom = data.nom || etudiant.nom;

    // classeId absent = inchangé ; null ou vide = retirer de la classe
    if (data.classeId !== undefined) {
      if (data.classeId === null || data.classeId === '') {
        etudiant.classeId = null;
      } else {
        const classe = await this.classeValide(Number(data.classeId), etudiant.institutId);
        etudiant.classeId = classe.id;
      }
    }

    await this.etudiantRepo.save(etudiant);
    return { message: 'Étudiant modifié.' };
  }

  async resetIdentifiant(id: number) {
    const etudiant = await this.etudiantRepo.findOne({ where: { id } });
    if (!etudiant) throw new NotFoundException('Étudiant introuvable');

    const nouvelIdentifiant = this.generateIdentifiant();
    const nouveauToken = uuidv4();

    etudiant.identifiant = nouvelIdentifiant;
    etudiant.token = nouveauToken;
    etudiant.statut = 'invite';

    await this.etudiantRepo.save(etudiant);

    // Renvoyer l'email
    try {
      await this.mailerService.sendMail({
        to: etudiant.email,
        subject: 'SmartClass — Nouvel identifiant',
        html: `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
          <h3>Bonjour ${etudiant.nom},</h3>
          <p>Votre identifiant a été réinitialisé.</p>
          <div style="background: #f4f4f4; padding: 15px; border-radius: 8px;">
            <p><strong>Votre nouvel identifiant :</strong> ${nouvelIdentifiant}</p>
          </div>
          <a href="http://localhost:3001/complete-profile?token=${nouveauToken}"
             style="background: #00e5ff; color: #000; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-weight: bold; display: inline-block; margin-top: 15px;">
            Compléter mon profil
          </a>
        </div>
      `,
      });
    } catch (err) {
      console.error('Email non envoyé:', err);
    }

    return { message: 'Identifiant réinitialisé.', identifiant: nouvelIdentifiant };


  }

  async importCsv(rows: Array<{ nom: string; email: string; cin: string; departement: string }>, institutId: number, departementRepo: Repository<any>) {
    const results = { succes: 0, echecs: [] as { ligne: any; raison: string }[] };

    for (const row of rows) {
      try {
        if (!row.email || !row.nom || !row.departement) {
          results.echecs.push({ ligne: row, raison: 'Colonnes manquantes' });
          continue;
        }

        const departement = await departementRepo.findOne({
          where: { nom: row.departement.trim(), institut: { id: institutId } },
        });

        if (!departement) {
          results.echecs.push({ ligne: row, raison: `Département "${row.departement}" introuvable` });
          continue;
        }

        const existing = await this.etudiantRepo.findOne({ where: { email: row.email.trim() } });
        if (existing) {
          results.echecs.push({ ligne: row, raison: 'Email déjà invité' });
          continue;
        }

        await this.inviterEtudiant(row.nom.trim(), row.email.trim(), institutId, undefined, departement.id);
        results.succes++;
      } catch (err: any) {
        results.echecs.push({ ligne: row, raison: err.message || 'Erreur inconnue' });
      }
    }

    return results;
  }
}