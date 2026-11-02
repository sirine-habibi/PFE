import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AlerteCapteur } from './entities/alerte-capteur.entity';
import { CapteursGateway } from './capteurs.gateway';

@Injectable()
export class AlertesService {
    private readonly logger = new Logger(AlertesService.name);
    constructor(
        @InjectRepository(AlerteCapteur) private readonly repo: Repository<AlerteCapteur>,
        private readonly gateway: CapteursGateway,
    ) { }

    creer(data: Partial<AlerteCapteur>) { return this.repo.save(this.repo.create(data)); }
    resoudre(id: number) { return this.repo.update(id, { resolue: true, resolueAt: new Date() }); }

    // ADMIN
    listerPourInstitut(institutId: number, resolue?: boolean, limit = 50) {
        return this.repo.find({
            where: { institutId, ...(resolue !== undefined && { resolue }) },
            order: { createdAt: 'DESC' }, take: limit,
        });
    }
    marquerVue(id: number, institutId: number) { return this.repo.update({ id, institutId }, { vue: true }); }
    compterActives(institutId: number) { return this.repo.count({ where: { institutId, resolue: false } }); }

    // SUPER ADMIN : synthèse
    statsParInstitut() {
        return this.repo.createQueryBuilder('a')
            .select('a.institutId', 'institutId')
            .addSelect(`COUNT(*) FILTER (WHERE a.resolue = false)::int`, 'actives')
            .addSelect(`COUNT(*) FILTER (WHERE a."createdAt" > NOW() - INTERVAL '24 hours')::int`, 'dernieres24h')
            .addSelect(`COUNT(*) FILTER (WHERE a."createdAt" > NOW() - INTERVAL '7 days')::int`, 'semaine')
            .groupBy('a.institutId').getRawMany();
    }

    // Escalade : alerte active depuis > 2 h → le super admin est prévenu une fois
    @Cron(CronExpression.EVERY_HOUR)
    async escalade() {
        const limit = new Date(Date.now() - 2 * 3600_000);
        const list = await this.repo.find({ where: { resolue: false, escaladee: false, createdAt: LessThan(limit) } });
        for (const a of list) {
            this.gateway.emitToSuperAdmin('alerte:escalade', a);
            await this.repo.update(a.id, { escaladee: true });
            this.logger.warn(`Escalade → super admin : ${a.salleNom} ${a.capteurLabel}`);
        }
    }

    /** Détail des alertes (super admin) — actives par défaut, filtrable par institut */
    listerToutes(filters: { institutId?: number; resolue?: boolean; limit?: number }) {
        const qb = this.repo.createQueryBuilder('a')
            .leftJoin('institut', 'i', 'i.id = a."institutId"')
            .addSelect('i.nom', 'institutNom')
            .orderBy('a.createdAt', 'DESC')
            .take(filters.limit ?? 100);
        if (filters.institutId) qb.andWhere('a.institutId = :iid', { iid: filters.institutId });
        if (filters.resolue !== undefined) qb.andWhere('a.resolue = :r', { r: filters.resolue });
        return qb.getRawAndEntities().then(({ entities, raw }) =>
            entities.map((e, i) => ({ ...e, institutNom: raw[i].institutNom })),
        );
    }
    async resoudreToutesPourDevice(deviceId: string) {
        const actives = await this.repo.find({ where: { deviceId, resolue: false } });
        for (const a of actives) {
            await this.repo.update(a.id, { resolue: true, resolueAt: new Date() });
            this.gateway.emitToSuperAdmin('alerte:count', { institutId: a.institutId, salleId: a.salleId, resolved: true });
        }
        return actives.length;
    }
}