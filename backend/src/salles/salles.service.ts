
import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomBytes, randomUUID } from 'crypto';
import * as bcrypt from 'bcrypt';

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

  // ============================================================
  // CRÉATION D'UNE SALLE ET GÉNÉRATION DES IDENTIFIANTS IA
  // ============================================================

  async createSalle(
    nom: string,
    capacite: number,
    type: string | undefined,
    camera_id: number | undefined,
    description: string | undefined,
    institutId: number,
    deviceId?: string | null,
    seuils?: SeuilsDto | null,
  ) {
    const existing = await this.salleRepo.findOne({
      where: { nom },
    });

    if (existing) {
      throw new ConflictException('Cette salle existe déjà');
    }

    if (deviceId) {
      const deviceExisting = await this.salleRepo.findOne({
        where: { deviceId },
      });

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
      deviceId: deviceId || null,
      seuils: seuils || null,
    });

    if (camera_id) {
      const camera = await this.cameraRepo.findOne({
        where: { id: camera_id },
      });

      if (camera) {
        salle.camera = camera;
      }
    }

    // Première sauvegarde pour obtenir l'identifiant de la salle
    await this.salleRepo.save(salle);

    // Génération des identifiants IA indépendants de l'ESP8266
    const aiDeviceId = `AI-${randomUUID()}`;
    const aiDeviceSecret = randomBytes(32).toString('base64url');

    // Le secret brut n'est jamais stocké en base
    const aiDeviceSecretHash = await bcrypt.hash(
      aiDeviceSecret,
      12,
    );

    salle.aiDeviceId = aiDeviceId;
    salle.aiDeviceSecretHash = aiDeviceSecretHash;
    salle.aiDeviceStatus = 'offline';
    salle.aiDeviceLastSeen = null;

    await this.salleRepo.save(salle);

    // Synchronisation ESP8266 existante
    if (deviceId) {
      await this.devices.syncDeviceForSalle(
        salle.id,
        institutId,
        deviceId,
        null,
      );
    }

    // Relecture sans le hash (select: false)
    const sallePublique = await this.salleRepo.findOne({
      where: { id: salle.id },
      relations: ['camera', 'institut'],
    });

    return {
      message: 'Salle créée avec succès',
      salle: sallePublique,

      // À communiquer au service Python une seule fois
      aiDeviceCredentials: {
        aiDeviceId,
        aiDeviceSecret,
      },
    };
  }

  // ============================================================
  // NOMBRE TOTAL DE SALLES (SUPER ADMIN)
  // ============================================================

  async countSalles() {
    const total = await this.salleRepo.count();

    return { total };
  }

  // ============================================================
  // LISTE DES SALLES
  // ============================================================

  async getSalles() {
    return this.salleRepo.find({
      relations: ['camera'],
      order: { nom: 'ASC' },
    });
  }

  async findByInstitut(institutId: number) {
    return this.salleRepo.find({
      where: { institutId },
      relations: ['camera', 'institut'],
      order: { id: 'DESC' },
    });
  }

  async findOne(id: number) {
    const salle = await this.salleRepo.findOne({
      where: { id },
      relations: ['camera'],
    });

    if (!salle) {
      throw new NotFoundException('Salle introuvable');
    }

    return salle;
  }

  // ============================================================
  // VÉRIFICATION DE L'APPARTENANCE À UN INSTITUT
  // ============================================================

  async findOneForInstitut(id: number, institutId: number) {
    const salle = await this.salleRepo.findOne({
      where: { id, institutId },
      relations: ['camera', 'institut'],
    });

    if (!salle) {
      throw new NotFoundException(
        'Salle introuvable dans votre institut',
      );
    }

    return salle;
  }



  // Générer les identifiants IA pour une salle existante
  async generateAiCredentialsForInstitut(
    id: number,
    institutId: number,
  ) {
    const salle = await this.salleRepo.findOne({
      where: { id, institutId },
    });

    if (!salle) {
      throw new NotFoundException(
        'Salle introuvable dans votre institut',
      );
    }

    // Ne pas remplacer des identifiants déjà configurés
    if (salle.aiDeviceId) {
      throw new ConflictException(
        'Cette salle possède déjà des identifiants IA',
      );
    }

    const aiDeviceId = `AI-${randomUUID()}`;
    const aiDeviceSecret = randomBytes(32).toString('base64url');

    const aiDeviceSecretHash = await bcrypt.hash(
      aiDeviceSecret,
      12,
    );

    salle.aiDeviceId = aiDeviceId;
    salle.aiDeviceSecretHash = aiDeviceSecretHash;
    salle.aiDeviceStatus = 'offline';
    salle.aiDeviceLastSeen = null;

    await this.salleRepo.save(salle);

    return {
      message: 'Identifiants IA générés avec succès',
      salleId: salle.id,
      aiDeviceCredentials: {
        aiDeviceId,
        aiDeviceSecret,
      },
    };
  }


  async regenerateAiCredentialsForInstitut(
    id: number,
    institutId: number,
  ) {
    const salle = await this.salleRepo.findOne({
      where: { id, institutId },
    });

    if (!salle) {
      throw new NotFoundException(
        'Salle introuvable dans votre institut',
      );
    }

    const aiDeviceId = `AI-${randomUUID()}`;
    const aiDeviceSecret = randomBytes(32).toString('base64url');

    const aiDeviceSecretHash = await bcrypt.hash(
      aiDeviceSecret,
      12,
    );

    salle.aiDeviceId = aiDeviceId;
    salle.aiDeviceSecretHash = aiDeviceSecretHash;
    salle.aiDeviceStatus = 'offline';
    salle.aiDeviceLastSeen = null;

    await this.salleRepo.save(salle);

    return {
      message: 'Identifiants IA renouvelés avec succès',
      salleId: salle.id,
      aiDeviceCredentials: {
        aiDeviceId,
        aiDeviceSecret,
      },
    };
  }

  // ============================================================
  // MODIFICATION D'UNE SALLE
  // ============================================================

  async updateSalleForInstitut(
    id: number,
    institutId: number,
    nom: string,
    capacite: number,
    type: string | undefined,
    camera_id: number | undefined,
    description: string | undefined,
    deviceId?: string | null,
    seuils?: SeuilsDto | null,
  ) {
    // Vérifier que la salle appartient à l'administrateur
    await this.findOneForInstitut(id, institutId);

    return this.updateSalle(
      id,
      nom,
      capacite,
      type,
      camera_id,
      description,
      deviceId,
      seuils,
    );
  }

  async updateSalle(
    id: number,
    nom: string,
    capacite: number,
    type: string | undefined,
    camera_id: number | undefined,
    description: string | undefined,
    deviceId?: string | null,
    seuils?: SeuilsDto | null,
  ) {
    const salle = await this.salleRepo.findOne({
      where: { id },
      relations: ['camera'],
    });

    if (!salle) {
      throw new NotFoundException('Salle introuvable');
    }

    const previousDeviceId = salle.deviceId;

    if (deviceId) {
      const deviceExisting = await this.salleRepo.findOne({
        where: { deviceId },
      });

      if (deviceExisting && deviceExisting.id !== id) {
        throw new ConflictException(
          `Ce Device ID est déjà associé à la salle "${deviceExisting.nom}"`,
        );
      }
    }

    salle.nom = nom;
    salle.capacite = capacite;

    if (type !== undefined) {
      salle.type = type as any;
    }

    if (description !== undefined) {
      salle.description = description as any;
    }

    if (deviceId !== undefined) {
      salle.deviceId = deviceId || null;
    }

    if (seuils !== undefined) {
      salle.seuils = seuils || null;
    }

    if (camera_id !== undefined) {
      if (camera_id) {
        const nouvelleCamera = await this.cameraRepo.findOne({
          where: { id: camera_id },
        });

        if (nouvelleCamera) {
          salle.camera = nouvelleCamera;
        }
      } else {
        salle.camera = null;
      }
    }

    await this.salleRepo.save(salle);

    // Synchronisation ESP8266 conservée
    await this.devices.syncDeviceForSalle(
      salle.id,
      salle.institutId,
      salle.deviceId || null,
      previousDeviceId,
    );

    return {
      message: 'Salle modifiée avec succès',
      salle,
    };
  }

  // ============================================================
  // SUPPRESSION D'UNE SALLE
  // ============================================================

  async deleteSalleForInstitut(id: number, institutId: number) {
    await this.findOneForInstitut(id, institutId);

    return this.deleteSalle(id);
  }

  async deleteSalle(id: number) {
    const salle = await this.salleRepo.findOne({
      where: { id },
    });

    if (!salle) {
      throw new NotFoundException('Salle introuvable');
    }

    if (salle.deviceId) {
      await this.devices.syncDeviceForSalle(
        id,
        salle.institutId,
        null,
        salle.deviceId,
      );
    }

    await this.salleRepo.delete(id);

    return {
      message: 'Salle supprimée avec succès',
    };
  }

  // ============================================================
  // GESTION DES ESP8266 EXISTANTE
  // ============================================================

  async findByDeviceId(deviceId: string) {
    return this.salleRepo.findOne({
      where: { deviceId },
    });
  }

  async updateDeviceStatus(deviceId: string, status: string) {
    const salle = await this.salleRepo.findOne({
      where: { deviceId },
    });

    if (!salle) return null;

    salle.deviceStatus = status;
    salle.deviceLastSeen = new Date();

    await this.salleRepo.save(salle);

    return salle;
  }

  async updateLastReadings(
    deviceId: string,
    capteur: string,
    valeur: number,
  ) {
    const salle = await this.salleRepo.findOne({
      where: { deviceId },
    });

    if (!salle) return null;

    salle.lastReadings = {
      ...(salle.lastReadings || {}),
      [capteur]: valeur,
    };

    salle.deviceLastSeen = new Date();

    await this.salleRepo.save(salle);

    return salle;
  }
}
