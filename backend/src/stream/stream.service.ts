import {
  Injectable, Logger, OnModuleInit, OnModuleDestroy, ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { spawn, ChildProcess } from 'child_process';
import { existsSync } from 'fs';
import { join, resolve } from 'path';
import { Camera } from '../cameras/camera.entity'; // ★ adapter le chemin si besoin

interface CurrentUser {
  role: string;
  institutId?: number;
}

@Injectable()
export class StreamService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(StreamService.name);
  private readonly GO2RTC_URL = process.env.GO2RTC_URL || 'http://localhost:1984';
  private go2rtcProcess: ChildProcess | null = null;

  constructor(
    @InjectRepository(Camera) private readonly cameraRepo: Repository<Camera>,
  ) { }

  // ── Démarrage automatique de go2rtc avec le backend ──
  async onModuleInit() {
    const dejaActif = await this.verifierGo2rtc();
    if (dejaActif) {
      this.logger.log('✅ go2rtc est déjà démarré et accessible');
      return;
    }

    this.logger.log('🎥 Démarrage automatique de go2rtc...');
    this.demarrerGo2rtc();

    // On attend un peu et on revérifie pour confirmer que ça a bien démarré
    await new Promise((r) => setTimeout(r, 1500));
    const ok = await this.verifierGo2rtc();
    if (ok) {
      this.logger.log('✅ go2rtc démarré avec succès');
    } else {
      this.logger.error('❌ go2rtc n\'a pas pu démarrer. Vérifiez le chemin GO2RTC_PATH dans .env');
    }
  }

  onModuleDestroy() {
    if (this.go2rtcProcess) {
      this.go2rtcProcess.kill();
      this.logger.log('🛑 go2rtc arrêté avec le backend');
    }
  }

  private async verifierGo2rtc(): Promise<boolean> {
    try {
      const res = await fetch(`${this.GO2RTC_URL}/api/streams`);
      return res.ok;
    } catch {
      return false;
    }
  }

  private demarrerGo2rtc() {
    const exePath = resolve(process.env.GO2RTC_PATH || join(process.cwd(), 'go2rtc', 'go2rtc.exe'));
    const configPath = resolve(process.env.GO2RTC_CONFIG || join(process.cwd(), 'go2rtc', 'go2rtc.yaml'));

    if (!existsSync(exePath)) {
      this.logger.error(`❌ go2rtc.exe introuvable à : ${exePath}`);
      this.logger.error('   → Vérifiez GO2RTC_PATH dans votre fichier .env');
      return;
    }

    this.go2rtcProcess = spawn(exePath, ['-config', configPath], {
      detached: false,
      stdio: 'ignore',
      windowsHide: true, // ★ pas de fenêtre console qui s'ouvre
    });

    this.go2rtcProcess.on('error', (err) => {
      this.logger.error(`❌ Impossible de lancer go2rtc : ${err.message}`);
    });

    this.go2rtcProcess.on('exit', (code) => {
      if (code !== null) {
        this.logger.warn(`⚠️ go2rtc s'est arrêté (code ${code})`);
      }
      this.go2rtcProcess = null;
    });
  }

  // ── Gestion des streams (inchangé, sécurisé) ──
  async startStream(cameraId: string, user: CurrentUser) {
    const camera = await this.cameraRepo.findOne({ where: { id: +cameraId } });

    if (!camera) {
      return { success: false, error: 'Caméra introuvable' };
    }

    if (user.role !== 'super_admin' && camera.institutId !== user.institutId) {
      throw new ForbiddenException('Accès refusé à cette caméra.');
    }

    const rtspUrl = camera.urlStream?.trim();
    if (!rtspUrl) {
      return { success: false, error: 'URL RTSP manquante pour cette caméra.' };
    }

    const streamName = `camera_${cameraId}`;
    const finalUrl = `ffmpeg:${rtspUrl}#video=h264#audio=aac`;

    this.logger.log(`🎬 Ajout stream: ${streamName}`);

    try {
      await fetch(`${this.GO2RTC_URL}/api/streams?src=${streamName}`, {
        method: 'DELETE',
      }).catch(() => { });

      const response = await fetch(
        `${this.GO2RTC_URL}/api/streams?name=${streamName}&src=${encodeURIComponent(finalUrl)}`,
        { method: 'PUT' },
      );

      if (!response.ok) {
        this.logger.error(`❌ go2rtc a refusé le stream ${streamName} (status ${response.status})`);
        return { success: false, error: 'go2rtc a refusé le flux.' };
      }

      this.logger.log(`✅ Stream ${streamName} ajouté avec succès`);
      await new Promise((resolve) => setTimeout(resolve, 1000));

      return { success: true, streamName };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erreur inconnue';
      this.logger.error(`❌ Erreur go2rtc pour ${streamName}: ${message}`);
      return { success: false, error: "go2rtc n'est pas accessible." };
    }
  }

  async stopStream(cameraId: string) {
    const streamName = `camera_${cameraId}`;
    this.logger.log(`🛑 Suppression stream: ${streamName}`);

    try {
      const response = await fetch(`${this.GO2RTC_URL}/api/streams?src=${streamName}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        this.logger.log(`✅ Stream ${streamName} supprimé`);
      }
      return { success: true, message: 'Stream supprimé' };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erreur inconnue';
      this.logger.warn(`⚠️ Erreur suppression: ${message}`);
      return { success: true, message: 'Stream déjà arrêté' };
    }
  }
}