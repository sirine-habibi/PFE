import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/users.entity';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private userRepo: Repository<User>,
    private jwtService: JwtService,
    private usersService: UsersService,
  ) { }

  // Changement du paramètre 'email' par 'identifier'
  async login(identifier: string, password: string) {
    // 1 - Cherche l'utilisateur par Email OU Username
    const user = await this.userRepo.findOne({
      where: [
        { email: identifier },
        { username: identifier }
      ],
      relations: ['institut', 'departement'],
    });

    // Message d'erreur générique pour la sécurité
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new UnauthorizedException('Email, Username ou mot de passe incorrect');
    }

    if (user.isBlocked) {
      throw new UnauthorizedException(
        'Votre compte a été désactivé par l\'administrateur. Contactez le support.'
      );
    }
    if (user.institut && user.institut.status === 'Archivé') {
      throw new UnauthorizedException(
        'Votre institut a été archivé. Contactez l\'administrateur pour plus d\'informations.'
      );
    }

    // --- LOGIQUE D'ACTIVATION AUTOMATIQUE ---
    if (!user.isActive) {
      await this.userRepo.update(user.id, { isActive: true });
      user.isActive = true; // On met à jour l'objet local pour le reste de la fonction
    }
    // auth.service.ts dans la méthode login()
    await this.usersService.updateLastLogin(user.id);
    // 3 - Génère le token JWT
    const payload = { id: user.id, email: user.email, role: user.role, institutId: user.institut?.id || null, institutNom: user.institut?.nom || null, departementId: user.departementId || null, departementNom: user.departement?.nom || null, };
    const token = this.jwtService.sign(payload);

    return {
      access_token: this.jwtService.sign(payload),
      token,
      role: user.role,
      isActive: user.isActive,
      isBlocked: user.isBlocked,
      nom: user.nom,
      prenom: user.prenom,
      email: user.email,
      username: user.username,
      user: {
        id: user.id,
        institut: user.institut,
        departement: user.departement || null,
      },
      institutId: user.institut?.id || null,
      departementId: user.departement?.id || null,
      departementNom: user.departement?.nom || null,
    };

  }
  async forgotPassword(identifier: string) {
    return this.usersService.requestPasswordReset(identifier);
  }

  async resetPasswordWithCode(identifier: string, code: string, newPassword: string) {
    return this.usersService.resetPasswordWithCode(identifier, code, newPassword);
  }
  async verifyCode(identifier: string, code: string) {
    return this.usersService.verifyResetCode(identifier, code);
  }
}