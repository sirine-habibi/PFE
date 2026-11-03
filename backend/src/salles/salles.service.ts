import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Salle } from './salle.entity';
import { Camera } from '../cameras/camera.entity';
import { SeuilsDto } from './dto/seuils.dto';
import { DevicesService } from '../capteurs/devices.service';

@Injectable()
export class SallesService {
  constructor(
    @InjectRepository(Salle)
    private salleRepo: Repository<Salle>,

    @InjectRepository(Camera)
    private cameraRepo: Repository<Camera>,
    private readonly devices: DevicesService,
  ) { }

  // Créer une salle avec liaison caméra automatique
  async createSalle(
    nom: string,
    capacite: number,
    type: string | undefined,
    camera_id: number | undefined,
    description: string | undefined,
    institutId: number,
    deviceId?: string | null, // ★ NOUVEAU
    seuils?: SeuilsDto | null,
  ) {
    const existing = await this.salleRepo.findOne({ where: { nom } });
    if (existing) throw new ConflictException('Cette salle existe déjà');

    // ★ NOUVEAU : vérifie qu'aucune autre salle n'utilise déjà ce deviceId
    if (deviceId) {
      const deviceExisting = await this.salleRepo.findOne({ where: { deviceId } });
      if (deviceExisting) {
        throw new ConflictException(
          `Ce Device ID est déjà associé à la salle "${deviceExisting.nom}"`,
        );
      }
    }

    const salle = this.salleRepo.create({
      nom,
      capacite,
      type,
      description,
      institutId,
      deviceId: deviceId || null, // ★ NOUVEAU
      seuils: seuils || null, // ★ NOUVEAU
    });

    if (camera_id) {
      const camera = await this.cameraRepo.findOne({ where: { id: camera_id } });
      if (camera) {
        salle.camera = camera;
      }
    }

    await this.salleRepo.save(salle);

    if (deviceId) {
      await this.devices.syncDeviceForSalle(salle.id, institutId, deviceId, null);
    }

    return { message: 'Salle créée avec succès', salle };
  }

  // Lister toutes les salles avec leurs caméras
  async getSalles() {
    return this.salleRepo.find({
      relations: ['camera'],
      order: { nom: 'ASC' },
    });
  }

  // Modifier une salle et mettre à jour la liaison
  async updateSalle(
    id: number,
    nom: string,
    capacite: number,
    type: string | undefined,
    camera_id: number | undefined,        // ← attention : pas `number | null`, le DTO donne `number | undefined`
    description: string | undefined,
    deviceId?: string | null,
    seuils?: SeuilsDto | null,
  ) {
    const salle = await this.salleRepo.findOne({
      where: { id },
      relations: ['camera'],
    });
    if (!salle) throw new NotFoundException('Salle introuvable');

    const previousDeviceId = salle.deviceId; // ★ capturé AVANT écrasement

    if (deviceId) {
      const deviceExisting = await this.salleRepo.findOne({ where: { deviceId } });
      if (deviceExisting && deviceExisting.id !== id) {
        throw new ConflictException(`Ce Device ID est déjà associé à la salle "${deviceExisting.nom}"`);
      }
    }
    salle.nom = nom;
    salle.capacite = capacite;
    salle.type = type ?? null as any;        // ou garde le type existant si non fourni
    salle.description = description ?? null as any;
    salle.deviceId = deviceId || null;
    salle.seuils = seuils || null;
    if (camera_id) {
      const nouvelleCamera = await this.cameraRepo.findOne({ where: { id: camera_id } });
      if (nouvelleCamera) {
        salle.camera = nouvelleCamera;
      }
    } else {
      salle.camera = null;
    }

    await this.salleRepo.save(salle);
    await this.devices.syncDeviceForSalle(salle.id, salle.institutId, deviceId || null, previousDeviceId);
    return { message: 'Salle modifiée avec succès', salle };
  }
  async deleteSalle(id: number) {
    const salle = await this.salleRepo.findOne({ where: { id } });
    if (!salle) throw new NotFoundException('Salle introuvable');
    if (salle.deviceId) {
      await this.devices.syncDeviceForSalle(id, salle.institutId, null, salle.deviceId);
    }
    await this.salleRepo.delete(id);
    return { message: 'Salle supprimée avec succès' };
  }
  async findByInstitut(institutId: number) {
    return this.salleRepo.find({
      where: { institutId },
      relations: ['camera', 'institut'],
      order: { id: 'DESC' },
    });
  }

  // ★ NOUVEAU : utilisé par CapteursService pour lier un message MQTT à une salle
  async findByDeviceId(deviceId: string) {
    return this.salleRepo.findOne({ where: { deviceId } });
  }

  // ★ NOUVEAU : liste des devices détectés côté MQTT mais non liés à une salle
  // (utile si tu veux l'exploiter plus tard côté frontend)
  async updateDeviceStatus(deviceId: string, status: string) {
    const salle = await this.salleRepo.findOne({ where: { deviceId } });
    if (!salle) return null;

    salle.deviceStatus = status;
    salle.deviceLastSeen = new Date();
    await this.salleRepo.save(salle);
    return salle;
  }

  // ★ NOUVEAU : met à jour les dernières valeurs de capteurs
  async updateLastReadings(deviceId: string, capteur: string, valeur: number) {
    const salle = await this.salleRepo.findOne({ where: { deviceId } });
    if (!salle) return null;

    salle.lastReadings = {
      ...(salle.lastReadings || {}),
      [capteur]: valeur,
    };
    salle.deviceLastSeen = new Date();
    await this.salleRepo.save(salle);
    return salle;
  }

  async findOne(id: number) {
    const salle = await this.salleRepo.findOne({ where: { id }, relations: ['camera'] });
    if (!salle) throw new NotFoundException('Salle introuvable');
    return salle;
  }
}