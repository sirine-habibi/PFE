import {
  Controller, Get, Param, Req,
  UseGuards, HttpException, HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { StreamService } from './stream.service';

@Controller('stream')
@UseGuards(JwtAuthGuard) // ★ protège les deux routes
export class StreamController {
  constructor(private readonly streamService: StreamService) { }

  @Get('start/:cameraId')
  async startStream(@Param('cameraId') cameraId: string, @Req() req) {
    const result = await this.streamService.startStream(cameraId, req.user);

    if (!result.success) {
      throw new HttpException(
        result.error || 'Erreur lors du démarrage',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
    return result;
  }

  @Get('stop/:cameraId')
  async stopStream(@Param('cameraId') cameraId: string) {
    return this.streamService.stopStream(cameraId);
  }
}