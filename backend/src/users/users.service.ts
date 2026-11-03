import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './users.entity';
import * as bcrypt from 'bcrypt';
import { MailerService } from '@nestjs-modules/mailer';
import { CreateUserDto } from './dto/create-user.dto';
import { CreateResponsableDto } from './dto/create-responsable.dto';
import { CreateAdminDto } from './dto/create-admin.dto';
import * as jwt from 'jsonwebtoken';
import { randomBytes } from 'crypto'; //Cryptographiquement sécurisé
import { Emploi } from '../emploi/emploi.entity';


@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepo: Repository<User>,
    @InjectRepository(Emploi)
    private emploiRepo: Repository<Emploi>,
    private readonly mailerService: MailerService,
  ) { }

  // ============================================================
  // UTILITAIRES PRIVÉS
  // ============================================================

  // ✅ Générateur de mot de passe cryptographiquement sécurisé
  private generatePassword(): string {
    const chars =
      'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#';
    const bytes = randomBytes(12);
    let password = '';
    for (let i = 0; i < 12; i++) {
      password += chars[bytes[i] % chars.length];
    }
    return password;
  }

  // ✅ Vérifier unicité email (réutilisable partout)
  private async checkEmailUnique(
    email: string,
    excludeId?: number,
  ): Promise<void> {
    const existing = await this.userRepo.findOne({ where: { email } });
    if (existing && existing.id !== excludeId) {
      throw new ConflictException('Cet e-mail est déjà utilisé.');
    }
  }

  // ============================================================
  // CRUD UNIVERSEL
  // ============================================================

  async create(createUserDto: CreateUserDto): Promise<User> {
    const newUser = this.userRepo.create(createUserDto);
    return this.userRepo.save(newUser);
  }

  // ✅ Méthode universelle UPDATE (remplace updateAdmin + updateEnseignant)
  async updateUser(id: number, updateData: any) {
    // 1. Supprimer les champs sensibles/non modifiables
    delete updateData.id;
    delete updateData.createdAt;
    delete updateData.password;
    delete updateData.role; // On ne change pas le rôle ici

    // 2. Récupérer l'utilisateur existant
    const user = await this.userRepo.findOne({
      where: { id },
      relations: ['institut'],
    });
    if (!user) throw new NotFoundException('Utilisateur non trouvé');

    // 3. Gérer emailPersonnel → email avec vérification unicité
    if (updateData.emailPersonnel) {
      await this.checkEmailUnique(updateData.emailPersonnel, id);
      updateData.email = updateData.emailPersonnel;
      delete updateData.emailPersonnel;
    }

    // 4. Gérer la relation institut
    if (updateData.institutId) {
      updateData.institut = { id: Number(updateData.institutId) };
      delete updateData.institutId;
    }

    // 5. Fusionner et sauvegarder
    Object.assign(user, updateData);
    await this.userRepo.save(user);

    return { message: 'Informations mises à jour avec succès' };
  }

  // ✅ Méthode universelle DELETE (remplace deleteAdmin + deleteEnseignant)
  async deleteUser(id: number) {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Utilisateur non trouvé');
    await this.userRepo.delete(id);
    return { message: 'Utilisateur supprimé avec succès' };
  }

  // ============================================================
  // ENSEIGNANTS
  // ============================================================

  async createEnseignant(
    nom: string,
    prenom: string,
    emailPersonnel: string,
    telephone: string,
    institutId: number,
    departementId?: number,
  ) {
    // 1. Vérifier unicité email
    await this.checkEmailUnique(emailPersonnel);

    // 2. Générer username unique
    const baseUsername = `${prenom.charAt(0).toLowerCase()}.${nom
      .toLowerCase()
      .replace(/\s/g, '')}`;

    const existingUser = await this.userRepo.findOne({
      where: { username: baseUsername },
    });
    const finalUsername = existingUser
      ? `${baseUsername}${Math.floor(Math.random() * 100)}`
      : baseUsername;

    // 3. Créer le compte
    const motDePasseClair = this.generatePassword();
    const hashedPassword = await bcrypt.hash(motDePasseClair, 10);

    const user = this.userRepo.create({
      nom,
      prenom,
      username: finalUsername,
      email: emailPersonnel,
      password: hashedPassword,
      role: 'enseignant',
      telephone,
      isActive: false,
      institut: { id: institutId },
      ...(departementId && { departementId }),
    });



    const savedEnseignant = await this.userRepo.save(user);

    // 4. Générer token de reset (comme admin et responsable)
    const resetToken = jwt.sign(
      {
        userId: savedEnseignant.id,
        email: savedEnseignant.email,
        purpose: 'first-login-reset',
      },
      process.env.JWT_SECRET || 'votre_secret_par_defaut',
      { expiresIn: '7d' },
    );

    const resetLink = `http://localhost:3001/change-password?token=${resetToken}`;

    // 5. Envoyer email de bienvenue
    try {
      await this.mailerService.sendMail({
        to: emailPersonnel,
        subject: 'Bienvenue sur SmartClass - Vos accès personnels',
        html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; 
                  margin: auto; background: #f9f9f9; padding: 20px;">
        <div style="background: #0a0a0a; padding: 20px; 
                    border-radius: 8px; text-align: center;">
          <h1 style="color: #00e5ff; margin: 0;">SmartClass</h1>
        </div>
        <div style="background: white; padding: 25px; 
                    border-radius: 8px; margin-top: 20px;">
          <h3>Bonjour ${prenom},</h3>
          <p>Votre compte enseignant a été créé avec succès.</p>
          <div style="background: #f1f5f9; padding: 15px; 
                      border-radius: 8px; margin: 20px 0;">
            <p><strong>Identifiant :</strong> ${finalUsername} 
               ou ${emailPersonnel}</p>
            <p><strong>Mot de passe :</strong> 
              <code style="background: #e0e7ff; padding: 4px 8px; 
                           border-radius: 4px;">${motDePasseClair}</code>
            </p>
          </div>
          <div style="background: #fef3c7; border-left: 4px solid #f59e0b; 
                      padding: 12px; margin: 20px 0; border-radius: 4px;">
            <p style="margin: 0; color: #92400e; font-size: 14px;">
              ⚠️ Modifiez votre mot de passe dès la première connexion.
            </p>
          </div>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetLink}"
               style="background: #00e5ff; color: #0a0a0a; 
                      padding: 14px 30px; text-decoration: none; 
                      border-radius: 8px; font-weight: bold;">
              🔑 Définir mon mot de passe
            </a>
          </div>
          <p style="color: #888; font-size: 12px; text-align: center;">
            Ce lien expirera dans 7 jours.
          </p>
        </div>
      </div>
    `,
      });
    } catch (error) {
      console.error('Email non envoyé mais compte créé :', error);
    }
    return {
      message: 'Compte créé avec succès.',
      username: finalUsername,
    };
  } // fin de la méthode createEnseignant


  async getEnseignants() {
    return this.userRepo.find({
      where: { role: 'enseignant' },
      select: [
        'id',
        'nom',
        'prenom',
        'username',
        'email',
        'telephone',
        'createdAt',
      ],
      order: { createdAt: 'DESC' },
    });
  }

  async getEnseignantsByInstitut(institutId: number) {
    const enseignants = await this.userRepo.find({
      where: {
        role: 'enseignant',
        institut: { id: institutId },
      },
      select: [
        'id',
        'nom',
        'prenom',
        'username',
        'email',
        'telephone',
        'createdAt',
        'isBlocked',
      ],
      relations: ['institut'],
      order: { createdAt: 'DESC' },
    });

    if (enseignants.length === 0) return enseignants;

    const ids = enseignants.map((u) => u.id);

    const raw = await this.emploiRepo
      .createQueryBuilder('e')
      .select('enseignant.id', 'enseignantId')
      .addSelect('COUNT(e.id)', 'count')
      .leftJoin('e.enseignant', 'enseignant')
      .where('enseignant.id IN (:...ids)', { ids })
      .groupBy('enseignant.id')
      .getRawMany();



    const countMap: Record<number, number> = {};
    raw.forEach((r) => {
      countMap[r.enseignantId] = parseInt(r.count, 10);
    });

    return enseignants.map((u) => ({
      ...u,
      seancesCount: countMap[u.id] || 0,
    }));
  }

  // ============================================================
  // RESET MOT DE PASSE
  // ============================================================

  async resetPassword(id: number) {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Utilisateur non trouvé.');

    const tempPassword = this.generatePassword();
    const hashedPassword = await bcrypt.hash(tempPassword, 10);
    await this.userRepo.update(id, { password: hashedPassword });

    const resetToken = jwt.sign(
      { userId: user.id, email: user.email, purpose: 'first-login-reset' },
      process.env.JWT_SECRET || 'votre_secret_par_defaut',
      { expiresIn: '7d' },
    );

    const resetLink = `http://localhost:3001/change-password?token=${resetToken}`;

    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: 'Réinitialisation de votre mot de passe - SmartClass',
        html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; 
                    margin: auto; padding: 20px;">
          <div style="background: white; padding: 25px; 
                      border-radius: 8px; 
                      box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
            <h3>Bonjour ${user.nom},</h3>
            <p>Un administrateur a réinitialisé votre mot de passe.</p>
            <div style="background: #f1f5f9; padding: 15px; 
                        border-radius: 8px; margin: 20px 0;">
              <p><strong>Mot de passe temporaire :</strong></p>
              <code style="background: #e0e7ff; padding: 8px 12px; 
                           border-radius: 4px; font-size: 16px; 
                           display: block; text-align: center; 
                           margin-top: 8px;">${tempPassword}</code>
            </div>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${resetLink}"
                 style="background: #00e5ff; color: #0a0a0a; 
                        padding: 14px 30px; text-decoration: none; 
                        border-radius: 8px; font-weight: bold;">
                🔑 Définir mon propre mot de passe
              </a>
            </div>
            <p style="color: #888; font-size: 12px; text-align: center;">
              Ce lien expirera dans 7 jours.
            </p>
          </div>
        </div>
      `,
      });
    } catch (error) {
      console.error('Email de reset non envoyé :', error);
      // ✅ Si l'email échoue, l'admin doit le savoir car sinon
      // l'utilisateur n'a aucun moyen de récupérer son mot de passe
      throw new BadRequestException(
        "Le mot de passe a été réinitialisé mais l'email n'a pas pu être envoyé. Veuillez réessayer.",
      );
    }

    // ✅ On ne renvoie plus tempPassword — seul l'email le contient
    return {
      message: `Mot de passe réinitialisé. Un email a été envoyé à ${user.email}.`,
    };
  }

  // ============================================================
  // ADMINS
  // ============================================================

  async createAdmin(data: CreateAdminDto) {
    // 1. Vérifier unicité email
    await this.checkEmailUnique(data.email);

    // 2. Vérifier unicité téléphone
    const existingPhone = await this.userRepo.findOne({
      where: { telephone: data.telephone },
    });
    if (existingPhone) {
      throw new ConflictException('Ce numéro de téléphone est déjà utilisé.');
    }

    // 3. Créer le compte
    const tempPassword = this.generatePassword();
    const hashedPassword = await bcrypt.hash(tempPassword, 10);
    const generatedUsername =
      data.nom.toLowerCase().replace(/\s+/g, '') +
      Math.floor(100 + Math.random() * 900);

    const admin = this.userRepo.create({
      nom: data.nom,
      prenom: '',
      email: data.email,
      telephone: data.telephone,
      username: generatedUsername,
      password: hashedPassword,
      role: 'admin',
      isActive: false,
      institut: { id: data.institutId },
    });

    const savedAdmin = await this.userRepo.save(admin);

    // 4. Générer token reset
    const resetToken = jwt.sign(
      {
        userId: savedAdmin.id,
        email: savedAdmin.email,
        purpose: 'first-login-reset',
      },
      process.env.JWT_SECRET || 'votre_secret_par_defaut',
      { expiresIn: '7d' },
    );

    const resetLink = `http://localhost:3001/change-password?token=${resetToken}`;

    // 5. Envoyer email
    try {
      await this.mailerService.sendMail({
        to: data.email,
        subject: 'Vos accès SmartClass - Compte Administrateur',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; 
                      margin: auto; background: #f9f9f9; padding: 20px;">
            <div style="background: #0a0a0a; padding: 20px; 
                        border-radius: 8px; text-align: center;">
              <h1 style="color: #00e5ff; margin: 0;">SmartClass</h1>
            </div>
            <div style="background: white; padding: 25px; 
                        border-radius: 8px; margin-top: 20px; 
                        box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
              <h3>Bonjour ${data.nom},</h3>
              <p>Votre compte Administrateur a été créé avec succès.</p>
              <div style="background: #f1f5f9; padding: 15px; 
                          border-radius: 8px; margin: 20px 0;">
                <p><strong>Identifiant :</strong> ${data.email} 
                   OU ${generatedUsername}</p>
                <p><strong>Mot de passe :</strong>
                  <code style="background: #e0e7ff; padding: 4px 8px; 
                               border-radius: 4px; 
                               color: #1e40af;">${tempPassword}</code>
                </p>
              </div>
              <div style="background: #fef3c7; border-left: 4px solid #f59e0b; 
                          padding: 12px; margin: 20px 0; border-radius: 4px;">
                <p style="margin: 0; color: #92400e; font-size: 14px;">
                  ⚠️ Modifiez votre mot de passe dès la première connexion.
                </p>
              </div>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${resetLink}"
                   style="background: #00e5ff; color: #0a0a0a; 
                          padding: 14px 30px; text-decoration: none; 
                          border-radius: 8px; font-weight: bold; 
                          font-size: 15px;">
                  🔑 Modifier mon mot de passe
                </a>
              </div>
              <p style="color: #888; font-size: 12px; text-align: center;">
                Ce lien expirera dans <strong>7 jours</strong>.
              </p>
            </div>
          </div>
        `,
      });
    } catch (e) {
      console.error("Erreur lors de l'envoi de l'email :", e);
    }

    return { message: 'Administrateur créé avec succès.' };
  }

  async getAdmins() {
    return this.userRepo.find({
      where: { role: 'admin' },
      relations: ['institut'],
      select: [
        'id',
        'nom',
        'username',
        'email',
        'role',
        'isActive',
        'isBlocked',
        'lastLogin',
        'createdAt',
        'telephone',
      ],
      order: { createdAt: 'DESC' },
    });
  }

  async toggleAdminStatus(id: number) {
    const user = await this.userRepo.findOneBy({ id });
    if (!user) throw new NotFoundException('Utilisateur non trouvé');
    await this.userRepo.update(id, { isActive: !user.isActive });
    return {
      message: user.isActive ? 'Compte désactivé' : 'Compte activé',
      newStatus: !user.isActive,
    };
  }


  async toggleBlockStatus(id: number) {
    const user = await this.userRepo.findOneBy({ id });

    if (!user) {
      throw new NotFoundException('Utilisateur non trouvé');
    }

    // Autoriser uniquement les enseignants et les administrateurs
    if (!['enseignant', 'admin', 'responsable'].includes(user.role)) {
      throw new BadRequestException(
        'Cette action est réservée aux enseignants, administrateurs et responsables.',
      );
    }

    // Inverser le statut du compte
    const newStatus = !user.isBlocked;

    // Enregistrer le nouveau statut dans PostgreSQL
    user.isBlocked = newStatus;
    await this.userRepo.save(user);

    return {
      message: newStatus
        ? 'Compte bloqué avec succès.'
        : 'Compte débloqué avec succès.',
      isBlocked: newStatus,
      userId: user.id,
    };
  }


  async getGlobalStats() {
    const totalAdmins = await this.userRepo.count({
      where: { role: 'admin' },
    });
    const activeAdmins = await this.userRepo.count({
      where: { role: 'admin', isActive: true },
    });
    return { totalAdmins, activeAdmins };
  }

  // ============================================================
  // RESPONSABLES
  // ============================================================

  async createResponsable(dto: CreateResponsableDto) {
    // 1. Vérifier unicité email
    await this.checkEmailUnique(dto.emailPersonnel);

    // 2. Vérifier département déjà assigné
    const existingResp = await this.userRepo.findOne({
      where: { role: 'responsable', departementId: dto.departementId },
    });
    if (existingResp) {
      throw new ConflictException(
        'Ce département a déjà un responsable assigné.',
      );
    }

    // 3. Générer username
    const baseUsername = `${dto.prenom.toLowerCase()}${dto.nom
      .toLowerCase()
      .replace(/\s/g, '')}`;
    const randomSuffix = Math.floor(100 + Math.random() * 900);
    const generatedUsername = `${baseUsername}${randomSuffix}`;

    // 4. Créer le compte
    const tempPassword = this.generatePassword();
    const hashedPassword = await bcrypt.hash(tempPassword, 10);

    const user = new User();
    user.nom = dto.nom;
    user.prenom = dto.prenom;
    user.email = dto.emailPersonnel;
    user.username = generatedUsername;
    user.password = hashedPassword;
    user.telephone = dto.telephone ?? '';
    user.role = 'responsable';
    user.departementId = dto.departementId;
    user.institut = { id: dto.institutId } as any;

    const savedResponsable = await this.userRepo.save(user);

    // 5. Générer token reset
    const resetToken = jwt.sign(
      {
        userId: savedResponsable.id,
        email: savedResponsable.email,
        purpose: 'first-login-reset',
      },
      process.env.JWT_SECRET || 'votre_secret_par_defaut',
      { expiresIn: '7d' },
    );

    const resetLink = `http://localhost:3001/change-password?token=${resetToken}`;

    // 6. Envoyer email
    try {
      await this.mailerService.sendMail({
        to: dto.emailPersonnel,
        subject: 'Bienvenue sur SmartClass - Vos accès Responsable',
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px;">
            <h3>Bonjour ${dto.prenom},</h3>
            <p>Votre compte Responsable de Département a été créé.</p>
            <div style="background: #f4f4f4; padding: 15px; 
                        border-radius: 8px; margin: 15px 0;">
              <p><strong>Identifiant :</strong> ${generatedUsername} 
                 ou ${dto.emailPersonnel}</p>
              <p><strong>Mot de passe temporaire :</strong> 
                <code>${tempPassword}</code>
              </p>
            </div>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${resetLink}"
                 style="background: #00e5ff; color: #0a0a0a; 
                        padding: 14px 30px; text-decoration: none; 
                        border-radius: 8px; font-weight: bold;">
                🔑 Définir mon mot de passe
              </a>
            </div>
            <p style="color: #888; font-size: 12px; text-align: center;">
              Ce lien expirera dans 7 jours.
            </p>
          </div>
        `,
      });
    } catch (error) {
      console.error('Email de bienvenue non envoyé :', error);
    }

    return savedResponsable;
  }

  async findUsersByRole(role: string, institutId?: number) {
    return this.userRepo.find({
      where: {
        role: role as any,
        ...(institutId && { institut: { id: institutId } }),
      },
      relations: ['departement'],
      order: { createdAt: 'DESC' },
    });
  }

  // ============================================================
  // UTILITAIRES AUTHENTIFICATION
  // ============================================================

  async update(id: number, updateData: Partial<User>) {
    await this.userRepo.update(id, updateData);
    return this.userRepo.findOne({ where: { id } });
  }

  async updateLastLogin(id: number): Promise<void> {
    await this.userRepo.update(id, { lastLogin: new Date() });
  }

  async changePasswordWithToken(token: string, newPassword: string) {
    try {
      // 1. Vérifier le token
      const decoded: any = jwt.verify(
        token,
        process.env.JWT_SECRET || 'votre_secret_par_defaut',
      );

      if (decoded.purpose !== 'first-login-reset' && decoded.purpose !== 'password-reset') {
        throw new BadRequestException('Token invalide pour cette action.');
      }

      // 2. Vérifier que l'utilisateur existe
      const user = await this.userRepo.findOne({
        where: { id: decoded.userId },
      });
      if (!user) throw new NotFoundException('Utilisateur introuvable.');

      // 3. Valider le mot de passe
      if (!newPassword || newPassword.length < 8) {
        throw new BadRequestException(
          'Le mot de passe doit contenir au moins 8 caractères.',
        );
      }

      // 4. Hash et mise à jour
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await this.userRepo.update(decoded.userId, {
        password: hashedPassword,
        isActive: true,
      });

      return {
        message:
          'Mot de passe modifié avec succès. Vous pouvez maintenant vous connecter.',
        email: user.email,
      };
    } catch (err: any) {
      if (err.name === 'TokenExpiredError') {
        throw new BadRequestException(
          'Le lien a expiré. Veuillez contacter votre administrateur.',
        );
      }
      if (err.name === 'JsonWebTokenError') {
        throw new BadRequestException('Lien invalide ou corrompu.');
      }
      throw err;
    }
  }
  async findById(id: number): Promise<User | null> {
    return this.userRepo.findOne({
      where: { id },
      relations: ['institut', 'departement'],
    });
  }

  // ============================================================
  // MOT DE PASSE OUBLIÉ (self-service, déclenché par l'utilisateur
  // lui-même — contrairement à resetPassword qui est déclenché par un admin)
  // ============================================================

  // ============================================================
  // MOT DE PASSE OUBLIÉ — code à 6 chiffres par email
  // ============================================================

  async requestPasswordReset(identifier: string) {
    const user = await this.userRepo.findOne({
      where: [{ email: identifier }, { telephone: identifier }],
    });

    if (!user) {
      throw new NotFoundException(
        "Aucun compte n'est associé à cet email ou ce numéro de téléphone.",
      );
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    await this.userRepo.update(user.id, {
      resetCode: code,
      resetCodeExpires: expires,
    });

    try {
      await this.mailerService.sendMail({
        to: user.email,
        subject: 'Votre code de réinitialisation - SmartClass',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; 
                      margin: auto; background: #f9f9f9; padding: 20px;">
            <div style="background: #0a0a0a; padding: 20px; 
                        border-radius: 8px; text-align: center;">
              <h1 style="color: #00e5ff; margin: 0;">SmartClass</h1>
            </div>
            <div style="background: white; padding: 25px; 
                        border-radius: 8px; margin-top: 20px; text-align: center;">
              <h3>Bonjour ${user.nom},</h3>
              <p>Voici votre code de réinitialisation de mot de passe :</p>
              <div style="font-size: 32px; letter-spacing: 8px; font-weight: bold; 
                          color: #0a0a0a; background: #e0e7ff; padding: 16px; 
                          border-radius: 8px; margin: 20px 0;">
                ${code}
              </div>
              <p style="color: #888; font-size: 12px;">
                Ce code expire dans <strong>10 minutes</strong>. Si vous n'êtes pas 
                à l'origine de cette demande, ignorez cet email.
              </p>
            </div>
          </div>
        `,
      });
    } catch (error) {
      console.error('Email du code non envoyé :', error);
      throw new BadRequestException(
        "Le code a été généré mais l'email n'a pas pu être envoyé.",
      );
    }

    return { message: 'Un code de réinitialisation vient de vous être envoyé par email.' };
  }

  async resetPasswordWithCode(identifier: string, code: string, newPassword: string) {
    const user = await this.userRepo.findOne({
      where: [{ email: identifier }, { telephone: identifier }],
    });

    if (!user || !user.resetCode || !user.resetCodeExpires) {
      throw new BadRequestException('Code invalide.');
    }
    if (user.resetCodeExpires < new Date()) {
      throw new BadRequestException('Ce code a expiré. Demandez-en un nouveau.');
    }
    if (user.resetCode !== code) {
      throw new BadRequestException('Code incorrect.');
    }
    if (!newPassword || newPassword.length < 8) {
      throw new BadRequestException('Le mot de passe doit contenir au moins 8 caractères.');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await this.userRepo.update(user.id, {
      password: hashedPassword,
      resetCode: undefined,
      resetCodeExpires: undefined,
    });

    return { message: 'Mot de passe réinitialisé avec succès.' };
  }

  async verifyResetCode(identifier: string, code: string) {
    const user = await this.userRepo.findOne({
      where: { email: identifier },
    });

    if (!user || !user.resetCode || !user.resetCodeExpires) {
      throw new BadRequestException('Code invalide.');
    }
    if (user.resetCodeExpires < new Date()) {
      throw new BadRequestException('Ce code a expiré. Demandez-en un nouveau.');
    }
    if (user.resetCode !== code) {
      throw new BadRequestException('Code incorrect.');
    }

    return { message: 'Code valide.' };
  }


}