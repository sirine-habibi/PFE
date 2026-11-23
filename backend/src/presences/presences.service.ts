
import {
    Injectable,
    BadRequestException,
    NotFoundException,
    ForbiddenException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Presence, StatutPresence, SourcePresence } from './presence.entity';
import { Etudiant } from '../etudiants/etudiant.entity';
import { Emploi } from '../emploi/emploi.entity';
import { Salle } from '../salles/salle.entity';

@Injectable()
export class PresencesService {
    constructor(
        @InjectRepository(Presence)
        private readonly presenceRepository: Repository<Presence>,

        @InjectRepository(Etudiant)
        private readonly etudiantRepository: Repository<Etudiant>,

        @InjectRepository(Emploi)
        private readonly emploiRepository: Repository<Emploi>,

        @InjectRepository(Salle)
        private readonly salleRepository: Repository<Salle>,
    ) { }

    async enregistrerPresenceIA(
        etudiantId: number,
        emploiId: number,
        salleId: number,
        institutId: number,
    ) {
        const salle = await this.salleRepository.findOne({
            where: { id: salleId, institutId, isActive: true },
        });

        if (!salle) {
            throw new ForbiddenException('Salle invalide ou inactive.');
        }

        const emploi = await this.emploiRepository.findOne({
            where: {
                id: emploiId,
                institutId,
            },
            relations: ['salle', 'classe'],
        });

        if (!emploi || !emploi.salle || emploi.salle.id !== salleId) {
            throw new ForbiddenException('Séance non autorisée pour cette salle.');
        }

        const etudiant = await this.etudiantRepository.findOne({
            where: {
                id: etudiantId,
                institutId,
            },
        });

        if (!etudiant) {
            throw new NotFoundException('Étudiant introuvable.');
        }

        if (!emploi.classeId || emploi.classeId !== etudiant.classeId) {
            throw new ForbiddenException(
                'Cet étudiant ne appartient pas à cette classe.',
            );
        }

        const now = new Date();

        const jour = new Intl.DateTimeFormat('fr-FR', {
            weekday: 'long',
            timeZone: 'Africa/Tunis',
        }).format(now);

        const jourCapitalise =
            jour.charAt(0).toUpperCase() + jour.slice(1);

        const heure = new Intl.DateTimeFormat('en-GB', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hourCycle: 'h23',
            timeZone: 'Africa/Tunis',
        }).format(now);

        if (
            emploi.jour !== jourCapitalise ||
            emploi.heureDebut > heure ||
            emploi.heureFin <= heure
        ) {
            throw new BadRequestException(
                'Cette séance n’est pas actuellement active.',
            );
        }

        const dateSeance = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Africa/Tunis',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).format(now);

        const existante = await this.presenceRepository.findOne({
            where: {
                etudiantId,
                emploiId,
                dateSeance,
            },
        });

        if (existante) {
            return {
                message: 'Présence déjà enregistrée.',
                nouvellePresence: false,
                presence: existante,
            };
        }

        const presence = this.presenceRepository.create({
            etudiantId,
            emploiId,
            dateSeance,
            heureArrivee: now,
            statut: StatutPresence.PRESENT,
            source: SourcePresence.IA,
        });

        try {
            const saved = await this.presenceRepository.save(presence);

            return {
                message: 'Présence enregistrée avec succès.',
                nouvellePresence: true,
                presence: saved,
            };
        } catch (error: any) {
            // Protection contre deux détections simultanées.
            if (error?.code === '23505') {
                const doublon = await this.presenceRepository.findOne({
                    where: { etudiantId, emploiId, dateSeance },
                });

                if (doublon) {
                    return {
                        message: 'Présence déjà enregistrée.',
                        nouvellePresence: false,
                        presence: doublon,
                    };
                }
            }

            throw error;
        }
    }




    async getPresencesPourUtilisateur(
        userId: number,
        institutId: number,
        role: string,
        departementId?: number,
    ) {
        if (!institutId) {
            throw new ForbiddenException('Institut non autorisé.');
        }

        if (!['enseignant', 'responsable', 'admin'].includes(role)) {
            throw new ForbiddenException('Accès refusé.');
        }

        const query = this.presenceRepository
            .createQueryBuilder('presence')
            .innerJoinAndSelect('presence.etudiant', 'etudiant')
            .innerJoinAndSelect('presence.emploi', 'emploi')
            .leftJoinAndSelect('emploi.classe', 'classe')
            .leftJoinAndSelect('emploi.salle', 'salle')
            .leftJoin('emploi.enseignant', 'enseignant')
            .where('emploi.institutId = :institutId', { institutId });

        if (role === 'enseignant') {
            query.andWhere('enseignant.id = :userId', { userId });
        }

        if (role === 'responsable') {
            if (!departementId) {
                throw new ForbiddenException(
                    'Département non autorisé.',
                );
            }

            query.andWhere(
                'classe.departementId = :departementId',
                { departementId },
            );
        }

        const presences = await query
            .orderBy('presence.dateSeance', 'DESC')
            .addOrderBy('presence.heureArrivee', 'DESC')
            .getMany();

        return {
            total: presences.length,
            presences,
        };
    }
    async getSeancesPourEnseignant(
        enseignantId: number,
        institutId: number,
    ) {
        if (!institutId) {
            throw new ForbiddenException('Institut non autorisé.');
        }

        const seances = await this.emploiRepository
            .createQueryBuilder('emploi')
            .leftJoinAndSelect('emploi.classe', 'classe')
            .leftJoinAndSelect('emploi.salle', 'salle')
            .innerJoin('emploi.enseignant', 'enseignant')
            .where('emploi.institutId = :institutId', { institutId })
            .andWhere('enseignant.id = :enseignantId', { enseignantId })
            .orderBy('emploi.jour', 'ASC')
            .addOrderBy('emploi.heureDebut', 'ASC')
            .getMany();

        return {
            total: seances.length,
            seances,
        };
    }
    async getHistoriqueEtudiantPourSeance(
        etudiantId: number,
        emploiId: number,
        userId: number,
        institutId: number,
        role: string,
        departementId?: number,
    ) {
        if (!institutId) {
            throw new ForbiddenException('Institut non autorisé.');
        }

        if (!['enseignant', 'responsable', 'admin'].includes(role)) {
            throw new ForbiddenException('Accès refusé.');
        }

        const emploi = await this.emploiRepository.findOne({
            where: {
                id: emploiId,
                institutId,
            },
            relations: ['classe'],
        });

        if (!emploi) {
            throw new NotFoundException('Séance introuvable.');
        }

        // Vérification des droits selon le rôle.
        if (role === 'enseignant') {
            const emploiAvecEnseignant = await this.emploiRepository
                .createQueryBuilder('emploi')
                .leftJoin('emploi.enseignant', 'enseignant')
                .where('emploi.id = :emploiId', { emploiId })
                .andWhere('enseignant.id = :userId', { userId })
                .getOne();

            if (!emploiAvecEnseignant) {
                throw new ForbiddenException(
                    'Cette séance ne vous appartient pas.',
                );
            }
        }

        if (role === 'responsable') {
            if (
                !departementId ||
                !emploi.classe ||
                emploi.classe.departementId !== departementId
            ) {
                throw new ForbiddenException(
                    'Cette séance ne appartient pas à votre département.',
                );
            }
        }

        const etudiant = await this.etudiantRepository.findOne({
            where: {
                id: etudiantId,
                institutId,
            },
        });

        if (!etudiant) {
            throw new NotFoundException('Étudiant introuvable.');
        }

        if (
            !emploi.classeId ||
            emploi.classeId !== etudiant.classeId
        ) {
            throw new BadRequestException(
                'Cet étudiant ne appartient pas à cette séance.',
            );
        }

        const historique = await this.presenceRepository.find({
            where: {
                etudiantId,
                emploiId,
            },
            order: {
                dateSeance: 'DESC',
            },
        });

        const statistiques = {
            total: historique.length,
            present: historique.filter(
                p => p.statut === StatutPresence.PRESENT,
            ).length,
            absent: historique.filter(
                p => p.statut === StatutPresence.ABSENT,
            ).length,
            retard: historique.filter(
                p => p.statut === StatutPresence.RETARD,
            ).length,
        };

        return {
            etudiant: {
                id: etudiant.id,
            },
            seance: {
                id: emploi.id,
                matiere: emploi.matiere,
                type: emploi.type,
                jour: emploi.jour,
                heureDebut: emploi.heureDebut,
                heureFin: emploi.heureFin,
            },
            statistiques,
            historique,
        };
    }


}
