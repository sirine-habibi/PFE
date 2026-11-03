
import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { UsersService } from '../users/users.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly usersService: UsersService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey:
        process.env.JWT_SECRET || 'smartclass_secret_jwt_2025',
    });
  }

  async validate(payload: any) {
    // Vérifier que le token contient bien l'identifiant attendu.
    const userId = Number(payload.id);

    if (!Number.isInteger(userId) || userId <= 0) {
      throw new UnauthorizedException('Token invalide.');
    }

    // Recharger le compte depuis PostgreSQL à chaque requête protégée.
    const user = await this.usersService.findById(userId);

    if (!user) {
      throw new UnauthorizedException('Compte introuvable.');
    }

    // Refuser immédiatement l'accès si le compte est bloqué.
    if (user.isBlocked) {
      throw new UnauthorizedException(
        'Votre compte a été bloqué par un administrateur.',
      );
    }

    // Retourner les informations actuelles, pas celles du token uniquement.
    return {
      userId: user.id,
      email: user.email,
      role: user.role,
      institutId: user.institut?.id,
      institutNom: (user.institut as any)?.nom,
      departementId: user.departementId,
      departementNom: (user.departement as any)?.nom,
    };
  }
}
