import { Controller, Post, Body } from '@nestjs/common';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) { }

  @Post('login')
  async login(@Body() body: { identifier: string; password: string }) {
    return this.authService.login(body.identifier, body.password);
  }

  @Post('forgot-password')
  async forgotPassword(@Body() body: { identifier: string }) {
    return this.authService.forgotPassword(body.identifier);
  }

  @Post('reset-password')
  async resetPassword(@Body() body: { identifier: string; code: string; newPassword: string }) {
    return this.authService.resetPasswordWithCode(body.identifier, body.code, body.newPassword);
  }

  @Post('verify-code')
  async verifyCode(@Body() body: { identifier: string; code: string }) {
    return this.authService.verifyCode(body.identifier, body.code);
  }
}