
import {
    Controller,
    Post,
    Body,
    BadRequestException,
} from '@nestjs/common';
import { AiDeviceAuthService } from './ai-device-auth.service';
import { Get, Req, UseGuards } from '@nestjs/common';
import { AiDeviceAuthGuard } from './ai-device-auth.guard';
import type { Request } from 'express';

@Controller('ai-device-auth')
export class AiDeviceAuthController {
    constructor(
        private readonly aiDeviceAuthService: AiDeviceAuthService,
    ) { }

    @Post('login')
    async login(
        @Body()
        body: {
            aiDeviceId: string;
            aiDeviceSecret: string;
        },
    ) {
        if (
            typeof body?.aiDeviceId !== 'string' ||
            typeof body?.aiDeviceSecret !== 'string'
        ) {
            throw new BadRequestException('Identifiants IA invalides');
        }

        return this.aiDeviceAuthService.authenticate(
            body.aiDeviceId,
            body.aiDeviceSecret,
        );
    }

    @Get('active-sessions')
    @UseGuards(AiDeviceAuthGuard)
    async getActiveSessions(@Req() req: Request) {
        const aiDevice = (req as any).aiDevice;

        return this.aiDeviceAuthService.getActiveSessionsForInstitut(
            aiDevice.institutId,
        );
    }
}
