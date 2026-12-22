import { Injectable, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan } from 'typeorm';
// Adaptez ces chemins à l'arborescence de votre projet
import { User } from '../users/users.entity';
import { Institut } from '../instituts/institut.entity';
import { Device } from '../capteurs/entities/device.entity';
import { Firmware } from '../capteurs/entities/firmware.entity';
import { Reclamation } from '../reclamations/reclamation.entity';

@Injectable()
export class SuperAdminDashboardService {
    constructor(
        @InjectRepository(User) private readonly users: Repository<User>,
        @InjectRepository(Institut) private readonly instituts: Repository<Institut>,
        @InjectRepository(Device) private readonly devices: Repository<Device>,
        @InjectRepository(Firmware) private readonly firmwares: Repository<Firmware>,
        @InjectRepository(Reclamation) private readonly reclamations: Repository<Reclamation>,
    ) { }

    async assertSuperAdmin(userId: number) {
        const user = userId ? await this.users.findOne({ where: { id: userId } }) : null;
        if (!user || user.role !== 'super_admin') {
            throw new ForbiddenException('Accès réservé au super administrateur');
        }
    }

    async getDashboard() {
        const il_y_a_15_min = new Date(Date.now() - 15 * 60 * 1000);

        const [instituts, admins, onlineAdmins, devices, firmware, ouvertes, plusAncienne, recentes, resolues] =
            await Promise.all([
                this.instituts.find({ order: { nom: 'ASC' } }),
                this.users.find({ where: { role: 'admin' } }),
                // Approximation : "en ligne" = connecté durant les 15 dernières minutes
                this.users.count({ where: { role: 'admin', lastLogin: MoreThan(il_y_a_15_min) } }),
                this.devices.find({ where: { archive: false } }),
                this.firmwares.findOne({ where: { active: true }, order: { uploadedAt: 'DESC' } }),
                this.reclamations.find({ where: { statut: 'ouverte' } }),
                this.reclamations.findOne({ where: { statut: 'ouverte' }, order: { createdAt: 'ASC' } }),
                this.reclamations.find({ where: { statut: 'ouverte' }, order: { createdAt: 'DESC' }, take: 3 }),
                this.reclamations.find({ where: { statut: 'resolue' }, order: { updatedAt: 'DESC' }, take: 4 }),
            ]);

        const institutNom = new Map(instituts.map((i) => [i.id, i.nom]));
        const isUpdating = (d: Device) => d.otaStatus === 'pending' || d.otaStatus === 'updating';
        const updating = devices.filter(isUpdating).length;
        const online = devices.filter((d) => !isUpdating(d) && d.status === 'online').length;
        const aJour = firmware ? devices.filter((d) => d.firmwareVersion === firmware.version).length : 0;
        const echecs = firmware
            ? devices.filter((d) => d.otaStatus === 'failed' && d.firmwareVersion !== firmware.version).length
            : 0;

        const activites = [
            ...devices
                .filter((d) => d.status === 'offline' && d.lastSeen)
                .map((d) => ({
                    id: `device-${d.id}`,
                    type: 'device_offline',
                    message: `${d.deviceId} est hors ligne · ${institutNom.get(d.institutId ?? 0) ?? 'Non affecté'}`,
                    createdAt: d.lastSeen as Date,
                })),
            ...resolues.map((r) => ({
                id: `reclamation-${r.id}`,
                type: 'reclamation_resolved',
                message: `Réclamation #${r.id} résolue`,
                createdAt: r.updatedAt,
            })),
            ...(firmware
                ? [{
                    id: `firmware-${firmware.id}`,
                    type: 'firmware',
                    message: `Firmware ${firmware.version} publié`,
                    createdAt: firmware.uploadedAt,
                }]
                : []),
        ]
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
            .slice(0, 4);

        return {
            // Les champs sont choisis un par un : aucun mot de passe n'est renvoyé
            instituts: instituts.map((i) => {
                const admin = admins.find((a) => a.institut?.id === i.id);
                const siens = devices.filter((d) => d.institutId === i.id);
                return {
                    id: i.id,
                    nom: i.nom,
                    sigle: this.sigle(i.nom),
                    ville: i.ville,
                    latitude: i.latitude,
                    longitude: i.longitude,
                    actif: admins.some(
                        (a) => a.institut?.id === i.id && a.isActive && !a.isBlocked,
                    ),
                    admin: admin ? { nom: `${admin.prenom} ${admin.nom}` } : null,
                    devices: siens.length,
                    devicesOnline: siens.filter((d) => d.status === 'online').length,
                    reclamationsOuvertes: ouvertes.filter((r) => r.institutId === i.id).length,
                };
            }),
            admins: { total: admins.length, online: onlineAdmins },
            iot: { total: devices.length, online, updating, offline: devices.length - online - updating },
            reclamations: {
                ouvertes: ouvertes.length,
                plusAncienne: plusAncienne?.createdAt ?? null,
                recentes: recentes.map((r) => ({
                    id: r.id,
                    objet: r.titre,
                    institut: r.institutNom || institutNom.get(r.institutId),
                    createdAt: r.createdAt,
                })),
            },
            firmware: {
                version: firmware?.version ?? null,
                total: devices.length,
                aJour,
                echecs,
                enAttente: firmware ? devices.length - aJour - echecs : 0,
            },
            activites,
        };
    }

    private sigle(nom: string) {
        const ignores = ['de', 'des', 'du', 'la', 'le', 'les', 'et', 'en'];
        return nom
            .split(/[\s'’-]+/)
            .filter((m) => m.length > 1 && !ignores.includes(m.toLowerCase()))
            .map((m) => m[0].toUpperCase())
            .join('')
            .slice(0, 6);
    }
}