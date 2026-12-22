import { Injectable, ConflictException, NotFoundException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not, IsNull, In } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Camera, CameraEtat } from './camera.entity';
import { CameraGateway } from './camera.gateway';
import { Device } from '../capteurs/entities/device.entity';
import * as net from 'net';

@Injectable()
export class CameraService {
  private readonly logger = new Logger(CameraService.name);

  // Nombre d'échecs consécutifs avant de déclarer la panne (évite faux positifs réseau)
  private readonly SEUIL_PANNE = 2;

  constructor(
    @InjectRepository(Camera)
    private readonly cameraRepo: Repository<Camera>,


    @InjectRepository(Device)
    private readonly deviceRepo: Repository<Device>,
    private readonly cameraGateway: CameraGateway,
  ) { }

  async create(data: Partial<Camera>): Promise<Camera> {
    // ✅ CORRIGÉ : Ne vérifie le conflit QUE si urlStream n'est pas vide
    if (data.urlStream && data.urlStream.trim() !== '') {
      const existingUrl = await this.cameraRepo.findOne({
        where: { urlStream: data.urlStream },
      });
      if (existingUrl) {
        throw new ConflictException(
          'Cette URL de flux est déjà utilisée par une autre caméra.',
        );
      }
    }

    const newCamera = this.cameraRepo.create({
      ...data,
      statut: data.statut || 'Active',
      estAffectee: false,
      fonctionneDansSalle: true,
      etat: CameraEtat.DISPONIBLE, // ✅ État initial
    });

    return await this.cameraRepo.save(newCamera);
  }

  async findAll(): Promise<Camera[]> {
    return await this.cameraRepo.find({
      relations: ['salle'],
      order: { createdAt: 'DESC' },
    });
  }

  async findByInstitut(institutId: number) {
    const cameras = await this.cameraRepo.find({
      where: { institut: { id: institutId } },
      relations: ['salle', 'institut'],
      order: { createdAt: 'DESC' },
    });

    const salleIds = cameras.filter((c) => c.salle).map((c) => c.salle.id);

    const devices = salleIds.length
      ? await this.deviceRepo.find({
        where: { salleId: In(salleIds), archive: false },
      })
      : [];

    return cameras.map((camera) => {
      const device = devices.find((d) => d.salleId === camera.salle?.id);
      return {
        ...camera,
        noeudIot: device
          ? { deviceId: device.deviceId, status: device.status, actif: device.actif }
          : null,
      };
    });
  }

  async findOne(id: number): Promise<Camera> {
    const camera = await this.cameraRepo.findOne({
      where: { id },
      relations: ['salle'],
    });
    if (!camera) {
      throw new NotFoundException(`Caméra avec l'ID ${id} non trouvée.`);
    }
    return camera;
  }

  async update(id: number, updateData: Partial<Camera>): Promise<Camera> {
    const camera = await this.findOne(id);

    // ✅ CORRIGÉ : Vérifie le conflit d'URL uniquement si elle change et n'est pas vide
    if (
      updateData.urlStream &&
      updateData.urlStream.trim() !== '' &&
      updateData.urlStream !== camera.urlStream
    ) {
      const existingUrl = await this.cameraRepo.findOne({
        where: { urlStream: updateData.urlStream },
      });
      if (existingUrl && existingUrl.id !== id) {
        throw new ConflictException(
          'Cette URL de flux est déjà utilisée par une autre caméra.',
        );
      }
    }

    Object.assign(camera, updateData);
    return await this.cameraRepo.save(camera);
  }

  async remove(id: number): Promise<void> {
    const result = await this.cameraRepo.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException(`Impossible de supprimer : caméra ${id} inexistante.`);
    }
  }

  // ============================================================
  // 🚨 SYSTÈME DE DÉTECTION DE PANNE
  // ============================================================

  /**
   * Teste manuellement une caméra (bouton "Tester" dans le frontend)
   */
  async testConnection(id: number): Promise<{ success: boolean; message: string }> {
    const camera = await this.findOne(id);
    const isAlive = await this.pingCamera(camera);

    if (isAlive) {
      return { success: true, message: `${camera.nom} répond correctement.` };
    } else {
      return { success: false, message: `${camera.nom} ne répond pas.` };
    }
  }

  /**
   * ⏰ CRON JOB : Vérifie l'état de TOUTES les caméras toutes les 30 secondes
   */
  @Cron(CronExpression.EVERY_30_SECONDS)
  async checkAllCamerasHealth() {
    const cameras = await this.cameraRepo.find({
      relations: ['salle'],
    });

    for (const camera of cameras) {
      await this.checkSingleCamera(camera);
    }
  }

  /**
   * Vérifie une caméra spécifique et met à jour son état si besoin
   */

  private async checkSingleCamera(camera: Camera) {
    if (camera.type.toUpperCase() === 'USB') {
      return;
    }
    const isAlive = await this.pingCamera(camera);

    if (!isAlive) {
      // ✅ Incrémente le compteur d'échecs (évite les faux positifs réseau)
      camera.echecsConsecutifs += 1;

      // Ne déclare la panne qu'après SEUIL_PANNE échecs consécutifs
      if (
        camera.echecsConsecutifs >= this.SEUIL_PANNE &&
        camera.etat !== CameraEtat.PANNE
      ) {
        const ancienEtat = camera.etat;
        camera.etat = CameraEtat.PANNE;
        camera.derniereVerification = new Date();
        await this.cameraRepo.save(camera);

        this.logger.warn(`🚨 Caméra "${camera.nom}" (ID: ${camera.id}) est tombée en panne !`);

        // 🔔 Notification temps réel
        this.cameraGateway.notifyCameraDown({
          id: camera.id,
          nom: camera.nom,
          salle: camera.salle?.nom || null,
          ancienEtat,
        });
      } else {
        camera.derniereVerification = new Date();
        await this.cameraRepo.save(camera);
      }
    } else {
      // ✅ La caméra répond
      const etaitEnPanne = camera.etat === CameraEtat.PANNE;

      camera.echecsConsecutifs = 0;
      camera.etat = camera.salle ? CameraEtat.SERVICE : CameraEtat.DISPONIBLE;
      camera.derniereVerification = new Date();
      await this.cameraRepo.save(camera);

      // 🔔 Si elle était en panne et revient → notifier le rétablissement
      if (etaitEnPanne) {
        this.logger.log(`✅ Caméra "${camera.nom}" est de nouveau en ligne.`);
        this.cameraGateway.notifyCameraUp({
          id: camera.id,
          nom: camera.nom,
          etat: camera.etat,
        });
      }
    }
  }

  /**
   * Teste la connectivité réseau réelle d'une caméra (TCP socket)
   */
  private async pingCamera(camera: Camera): Promise<boolean> {
    if (camera.type === 'USB') {
      return true;
    }

    if (!camera.urlStream) {
      return false;
    }

    try {
      const { hostname, port } = this.extractHostPort(camera.urlStream, camera.type);
      return await this.testTcpConnection(hostname, port);
    } catch (err: unknown) {
      // ✅ CORRIGÉ : Vérification du type avant d'accéder à .message
      const errorMessage = err instanceof Error ? err.message : String(err);
      this.logger.error(`Erreur ping caméra ${camera.nom}: ${errorMessage}`);
      return false;
    }
  }

  /**
   * Extrait l'hôte et le port depuis l'URL (RTSP ou HTTP)
   */
  private extractHostPort(urlStream: string, type: string): { hostname: string; port: number } {
    try {
      // Remplace rtsp:// par http:// temporairement pour utiliser l'API URL native
      const cleanUrl = urlStream.replace('rtsp://', 'http://');
      const url = new URL(cleanUrl);
      const port = url.port ? parseInt(url.port) : (type === 'RTSP' || type === 'NVR' ? 554 : 80);
      return { hostname: url.hostname, port };
    } catch {
      throw new Error('URL invalide');
    }
  }

  /**
   * Test de connexion TCP brute avec timeout
   */
  private testTcpConnection(hostname: string, port: number, timeoutMs = 3000): Promise<boolean> {
    return new Promise((resolve) => {
      const socket = new net.Socket();
      let resolved = false;

      const finish = (result: boolean) => {
        if (!resolved) {
          resolved = true;
          socket.destroy();
          resolve(result);
        }
      };

      socket.setTimeout(timeoutMs);

      socket.once('connect', () => finish(true));
      socket.once('timeout', () => finish(false));
      socket.once('error', () => finish(false));

      socket.connect(port, hostname);
    });
  }


  // Recuperer la camera USB associee a une salle
  async findUsbBySalle(salleId: number) {

    const camera = await this.cameraRepo.findOne({
      where: {
        salle: {
          id: salleId,
        },
      },
      relations: ['salle'],
    });

    if (!camera) {
      throw new NotFoundException(
        `Aucune camera associee a la salle ${salleId}.`,
      );
    }

    if (camera.type.toUpperCase() !== 'USB') {
      throw new ConflictException(
        'La camera associee a cette salle n’est pas USB.',
      );
    }

    return {
      success: true,
      salleId,
      cameraId: camera.id,
      nom: camera.nom,
      type: camera.type,
      etat: camera.etat,
    };
  }

  async updateUsbStatus(data: {
    cameraId: number;
    index: number;
    connected: boolean;
  }) {
    const camera = await this.findOne(data.cameraId);

    if (camera.type.toUpperCase() !== 'USB') {
      throw new ConflictException('Cette caméra n’est pas de type USB.');
    }

    camera.etat = data.connected
      ? (camera.salle ? CameraEtat.SERVICE : CameraEtat.DISPONIBLE)
      : CameraEtat.PANNE;

    camera.derniereVerification = new Date();

    await this.cameraRepo.save(camera);

    return {
      success: true,
      cameraId: camera.id,
      indexActif: data.connected ? data.index : null,
      etat: camera.etat,
    };
  }
}