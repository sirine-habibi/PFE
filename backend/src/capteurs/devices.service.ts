import { Injectable, Logger, NotFoundException, ForbiddenException, ConflictException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, LessThan, Not } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Device } from './entities/device.entity';
import { Salle } from '../salles/salle.entity';
import { Institut } from '../instituts/institut.entity';
import { CapteursGateway } from './capteurs.gateway';
import { AlertesService } from './alertes.service';

const OFFLINE_TIMEOUT_MS = 120_000;
const THROTTLE_MS = 10_000;

@Injectable()
export class DevicesService implements OnModuleInit {
    private readonly logger = new Logger(DevicesService.name);
    constructor(
        @InjectRepository(Device) private readonly deviceRepo: Repository<Device>,
        @InjectRepository(Salle) private readonly salleRepo: Repository<Salle>,
        @InjectRepository(Institut) private readonly institutRepo: Repository<Institut>,
        private readonly gateway: CapteursGateway,
        private readonly alertes: AlertesService,
    ) { }

    async onModuleInit() {
        const salles = await this.salleRepo.find({ where: { deviceId: Not(IsNull()) } });
        for (const s of salles) {
            let d = await this.deviceRepo.findOne({ where: { deviceId: s.deviceId! } });
            if (!d) {
                d = this.deviceRepo.create({
                    deviceId: s.deviceId!,
                    status: s.deviceStatus === 'online' ? 'online' : 'offline',
                    lastSeen: s.deviceLastSeen ?? null,
                });
            }
            if (d.etat !== 'assigne' || d.salleId !== s.id || d.institutId !== s.institutId) {
                d.etat = 'assigne';
                d.salleId = s.id;
                d.institutId = s.institutId;
                await this.deviceRepo.save(d);
                this.logger.log(`🔗 ${s.deviceId} synchronisé → salle "${s.nom}" (institut #${s.institutId})`);
            }
        }
    }
    // ── MQTT : appelé pour chaque message ──

    async touch(deviceId: string, online = true): Promise<Device> {
        const now = new Date();
        let d = await this.deviceRepo.findOne({ where: { deviceId } });
        const isNew = !d;

        if (!d) {
            d = this.deviceRepo.create({ deviceId, etat: 'detecte', status: 'online', lastSeen: now });
        }

        // ★ Une salle référence déjà ce device → on le raccroche automatiquement
        if (d.etat === 'detecte') {
            const salle = await this.salleRepo.findOne({ where: { deviceId } });
            if (salle) {
                d.etat = 'assigne';
                d.salleId = salle.id;
                d.institutId = salle.institutId;
            }
        }

        const newStatus = online ? 'online' : 'offline';
        const changed = isNew || d.status !== newStatus;
        const stale = !d.lastSeen || now.getTime() - d.lastSeen.getTime() > THROTTLE_MS;

        if (changed || stale) {
            d.status = newStatus;
            d.lastSeen = now;
            d = await this.deviceRepo.save(d);
            if (isNew) {
                this.logger.log(`🆕 Nouveau device : ${deviceId}`);
                this.gateway.emitToSuperAdmin('device:detected', d);
            } else if (changed) {
                this.gateway.emitToSuperAdmin('device:changed', d);
            }
        }
        return d;
    }
    @Cron(CronExpression.EVERY_30_SECONDS)
    async markStaleOffline() {
        const stale = await this.deviceRepo.find({ where: { status: 'online', lastSeen: LessThan(new Date(Date.now() - OFFLINE_TIMEOUT_MS)) } });
        for (const d of stale) {
            d.status = 'offline'; await this.deviceRepo.save(d);
            if (d.salleId) await this.salleRepo.update({ id: d.salleId }, { deviceStatus: 'offline' });
            this.gateway.emitToSuperAdmin('device:changed', d);
            this.gateway.emitDeviceStatus(d.deviceId, 'offline', d.salleId, d.institutId);
        }
    }

    // ── SUPER ADMIN (lecture) ──
    findAll(f: { institutId?: number; q?: string }) {
        const qb = this.deviceRepo.createQueryBuilder('d')
            .leftJoinAndSelect('d.institut', 'institut').leftJoinAndSelect('d.salle', 'salle')
            .where('d.archive = false')                                    // ★ AJOUTÉ
            .orderBy('d.lastSeen', 'DESC', 'NULLS LAST');
        if (f.institutId) qb.andWhere('d.institutId = :iid', { iid: f.institutId });
        if (f.q) qb.andWhere('(d.deviceId ILIKE :q OR institut.nom ILIKE :q OR salle.nom ILIKE :q)', { q: `%${f.q}%` });
        return qb.getMany();
    }

    async stats() {
        const all = await this.deviceRepo.find({ where: { archive: false } });
        return {
            total: all.length,
            online: all.filter((d) => d.status === 'online').length,
            offline: all.filter((d) => d.status !== 'online').length,
            nonAffectes: all.filter((d) => d.etat === 'detecte').length,
            affectes: all.filter((d) => d.etat === 'assigne').length,
        };
    }
    findDetectes() {
        return this.deviceRepo.find({
            where: { etat: 'detecte', archive: false },                     // ★ AJOUTÉ
            relations: ['institut'],
            order: { lastSeen: 'DESC' },
        });
    }


    statsParInstitut() {
        return this.institutRepo.createQueryBuilder('i')
            .leftJoin(Device, 'd', 'd."institutId" = i.id')
            .select('i.id', 'institutId').addSelect('i.nom', 'nom').addSelect('i.ville', 'ville')
            .addSelect('COUNT(d.id)::int', 'total')
            .addSelect(`COALESCE(SUM(CASE WHEN d.status = 'online' THEN 1 ELSE 0 END),0)::int`, 'online')
            .addSelect(`COALESCE(SUM(CASE WHEN d.status <> 'online' THEN 1 ELSE 0 END),0)::int`, 'offline')
            .groupBy('i.id').orderBy('total', 'DESC').getRawMany();
    }

    // ── ADMIN : devices attribués à MON institut, pas encore liés à une salle ──
    findUnassigned(institutId: number) {
        return this.deviceRepo.find({
            where: { etat: 'detecte', institutId, archive: false },
            order: { lastSeen: 'DESC' },
        });
    }
    // ── SUPER ADMIN : affectation directe à un institut ──
    findNonAttribues() {
        return this.deviceRepo.find({
            where: { institutId: IsNull() },
            order: { lastSeen: 'DESC' },
        });
    }

    async attribuerInstitut(deviceId: string, institutId: number): Promise<Device> {
        const d = await this.getOrFail(deviceId);
        if (d.etat === 'assigne') {
            throw new ConflictException('Ce device est déjà lié à une salle, il ne peut pas être réattribué directement.');
        }
        const institut = await this.institutRepo.findOne({ where: { id: institutId } });
        if (!institut) throw new NotFoundException('Institut introuvable.');

        d.institutId = institutId;
        await this.deviceRepo.save(d);
        this.gateway.emitToSuperAdmin('device:changed', d);
        return d;
    }
    async linkToSalle(salleId: number, deviceId: string, institutId: number) {
        const salle = await this.salleRepo.findOne({ where: { id: salleId } });
        if (!salle) throw new NotFoundException('Salle introuvable.');
        if (salle.institutId !== institutId) throw new ForbiddenException('Cette salle n’appartient pas à votre institut.');
        const d = await this.getOrFail(deviceId);
        if (d.salleId && d.salleId !== salle.id) throw new ConflictException('Ce device est déjà lié à une autre salle.');

        if (salle.deviceId && salle.deviceId !== deviceId)
            await this.deviceRepo.update({ deviceId: salle.deviceId }, { salleId: null, institutId: null, etat: 'detecte' });

        d.salleId = salle.id; d.institutId = salle.institutId; d.etat = 'assigne';
        await this.deviceRepo.save(d);
        salle.deviceId = deviceId; salle.deviceStatus = d.status; salle.deviceLastSeen = d.lastSeen; salle.lastReadings = null;
        await this.salleRepo.save(salle);
        this.gateway.emitToSuperAdmin('device:changed', d);
        return salle;
    }

    async unlinkFromSalle(salleId: number, institutId: number) {
        const salle = await this.salleRepo.findOne({ where: { id: salleId } });
        if (!salle) throw new NotFoundException('Salle introuvable.');
        if (salle.institutId !== institutId) throw new ForbiddenException('Cette salle n’appartient pas à votre institut.');
        if (salle.deviceId) {
            const d = await this.deviceRepo.findOne({ where: { deviceId: salle.deviceId } });
            if (d) { d.salleId = null; d.institutId = null; d.etat = 'detecte'; await this.deviceRepo.save(d); this.gateway.emitToSuperAdmin('device:changed', d); }
        }
        salle.deviceId = null; salle.deviceStatus = 'offline'; salle.lastReadings = null;
        return this.salleRepo.save(salle);
    }

    private async getOrFail(deviceId: string) {
        const d = await this.deviceRepo.findOne({ where: { deviceId } });
        if (!d) throw new NotFoundException(`Device "${deviceId}" introuvable.`);
        return d;
    }
    // ── Usage interne (appelé par SallesService) : synchronise Device ↔ Salle ──
    async syncDeviceForSalle(salleId: number, institutId: number, deviceId: string | null, previousDeviceId: string | null | undefined) {
        // Le device précédent est retiré (changé ou supprimé) → il redevient libre
        if (previousDeviceId && previousDeviceId !== deviceId) {
            await this.deviceRepo.update(
                { deviceId: previousDeviceId },
                { salleId: null, institutId: null, etat: 'detecte' },
            );
            const old = await this.deviceRepo.findOne({ where: { deviceId: previousDeviceId } });
            if (old) this.gateway.emitToSuperAdmin('device:changed', old);
        }

        // Un nouveau device est lié
        if (deviceId && deviceId !== previousDeviceId) {
            const d = await this.deviceRepo.findOne({ where: { deviceId } });
            if (!d) {
                throw new NotFoundException(`Device "${deviceId}" introuvable — il doit avoir déjà publié au moins une fois en MQTT.`);
            }
            if (d.salleId && d.salleId !== salleId) {
                throw new ConflictException('Ce device est déjà lié à une autre salle.');
            }
            d.salleId = salleId;
            d.institutId = institutId;
            d.etat = 'assigne';
            await this.deviceRepo.save(d);
            this.gateway.emitToSuperAdmin('device:changed', d);
        }
    }

    // ── Pause temporaire (n'affecte pas la liaison salle/institut) ──
    async toggleActif(deviceId: string, actif: boolean): Promise<Device> {
        const d = await this.getOrFail(deviceId);
        d.actif = actif;
        if (!actif) {
            d.status = 'offline'; // ★ force offline en base quand désactivé
        }
        await this.deviceRepo.save(d);

        // ★ Synchroniser la salle liée si elle existe
        if (d.salleId) {
            await this.salleRepo.update(
                { id: d.salleId },
                { deviceStatus: actif ? d.status : 'offline' },
            );
        }

        if (!actif) {
            await this.alertes.resoudreToutesPourDevice(deviceId);
        }
        this.gateway.emitDeviceChanged(d); // ★ remplace emitToSuperAdmin
        return d;
    }

    // ── Panne définitive : archive et libère proprement la salle si liée ──
    async archiverDevice(deviceId: string, raison?: string): Promise<Device> {
        const d = await this.getOrFail(deviceId);

        if (d.salleId) {
            await this.salleRepo.update({ id: d.salleId }, { deviceId: null, deviceStatus: 'offline', lastReadings: null });
        }
        await this.alertes.resoudreToutesPourDevice(deviceId);

        d.archive = true;
        d.archivedAt = new Date();
        d.archiveRaison = raison || null;
        d.actif = false;
        // institutId / salleId / etat volontairement conservés → historique consultable
        await this.deviceRepo.save(d);
        this.gateway.emitToSuperAdmin('device:changed', d);
        return d;
    }

    async desarchiverDevice(deviceId: string): Promise<Device> {
        const d = await this.getOrFail(deviceId);
        // Remise à zéro complète : la salle a pu être réattribuée à un autre device entre-temps
        d.archive = false;
        d.archivedAt = null;
        d.archiveRaison = null;
        d.actif = true;
        d.etat = 'detecte';
        d.institutId = null;
        d.salleId = null;
        await this.deviceRepo.save(d);
        this.gateway.emitToSuperAdmin('device:changed', d);
        return d;
    }



    findArchives() {
        return this.deviceRepo.find({
            where: { archive: true },
            relations: ['institut', 'salle'],
            order: { archivedAt: 'DESC' },
        });
    }



    async handleOtaAck(deviceId: string, message: string): Promise<void> {
        // Formats attendus depuis le firmware ESP32 :
        //   "ota:success:1.2.3"   → mise à jour réussie, nouvelle version
        //   "ota:failed:<raison>" → échec
        const d = await this.deviceRepo.findOne({ where: { deviceId } });
        if (!d) return;

        const parts = message.split(':');
        const status = parts[1];

        if (status === 'success') {
            d.otaStatus = 'success';
            d.firmwareVersion = parts[2] || d.firmwareVersion;
            d.otaError = null;
        } else if (status === 'failed') {
            d.otaStatus = 'failed';
            d.otaError = parts.slice(2).join(':') || 'Erreur inconnue';
        } else {
            return; // format non reconnu, on ignore
        }

        await this.deviceRepo.save(d);
        this.gateway.emitToSuperAdmin('device:ota', {
            deviceId,
            otaStatus: d.otaStatus,
            version: d.firmwareVersion,
            error: d.otaError,
        });
    }

    async updateFirmwareVersion(deviceId: string, version: string): Promise<void> {
        // Appelé si le device publie sa version au boot (topic dédié) — voir capteurs.service.ts
        const d = await this.deviceRepo.findOne({ where: { deviceId } });
        if (!d) return;
        d.firmwareVersion = version.trim();
        if (d.otaStatus === 'pending' || d.otaStatus === 'updating') d.otaStatus = 'success';
        await this.deviceRepo.save(d);
        this.gateway.emitToSuperAdmin('device:changed', d);
    }

    async supprimerDefinitivement(deviceId: string): Promise<void> {
        const d = await this.getOrFail(deviceId);

        if (!d.archive) {
            throw new ConflictException(
                'Ce device doit être archivé avant de pouvoir être supprimé définitivement.'
            );
        }

        // Sécurité réelle : vérifier qu'aucune salle active ne référence encore ce deviceId
        const salleActive = await this.salleRepo.findOne({ where: { deviceId } });
        if (salleActive) {
            throw new ConflictException(
                'Ce device est encore référencé par une salle active, impossible de le supprimer.'
            );
        }

        await this.deviceRepo.delete({ deviceId });
        this.gateway.emitDeviceChanged({ deviceId, deleted: true, institutId: d.institutId });
    }
}