
import {
    Injectable,
    CanActivate,
    ExecutionContext,
    UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AiDeviceAuthGuard implements CanActivate {
    constructor(private readonly jwtService: JwtService) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const request = context.switchToHttp().getRequest();

        const authHeader = request.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            throw new UnauthorizedException('Token IA manquant');
        }

        const token = authHeader.substring(7);
        const jwtSecret = process.env.AI_DEVICE_JWT_SECRET;

        if (!jwtSecret) {
            throw new UnauthorizedException('Configuration JWT IA manquante');
        }

        try {
            const payload = await this.jwtService.verifyAsync(token, {
                secret: jwtSecret,
            });

            if (payload.type !== 'ai_device' || !payload.sub) {
                throw new UnauthorizedException('Token IA invalide');
            }

            request.aiDevice = {
                salleId: Number(payload.sub),
                institutId: Number(payload.institutId),
                aiDeviceId: payload.aiDeviceId,
            };

            return true;
        } catch {
            throw new UnauthorizedException('Token IA invalide ou expiré');
        }
    }
}
