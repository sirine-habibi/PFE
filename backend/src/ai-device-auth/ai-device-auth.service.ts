
import {
    Injectable,
    UnauthorizedException,
    InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Salle } from '../salles/salle.entity';
import { Emploi } from '../emploi/emploi.entity';
import { Etudiant } from '../etudiants/etudiant.entity';
import { Camera } from '../cameras/camera.entity';

@Injectable()
export class AiDeviceAuthService {
    constructor(
        @InjectRepository(Salle)
        private readonly salleRepository: Repository<Salle>,
        private readonly jwtService: JwtService,
        @InjectRepository(Emploi)
        private readonly emploiRepository: Repository<Emploi>,

        @InjectRepository(Etudiant)
        private readonly etudiantRepository: Repository<Etudiant>,
        @InjectRepository(Camera)
        private readonly cameraRepository: Repository<Camera>,
    ) { }

    async authenticate(aiDeviceId: string, aiDeviceSecret: string) {
        if (!aiDeviceId || !aiDeviceSecret) {
            throw new UnauthorizedException('Identifiants IA manquants');
        }

        const salle = await this.salleRepository
            .createQueryBuilder('salle')
            .addSelect('salle.aiDeviceSecretHash')
            .where('salle.aiDeviceId = :aiDeviceId', { aiDeviceId })
            .getOne();

        if (!salle || !salle.aiDeviceSecretHash) {
            throw new UnauthorizedException('Identifiants IA invalides');
        }

        const secretValide = await bcrypt.compare(
            aiDeviceSecret,
            salle.aiDeviceSecretHash,
        );

        if (!secretValide) {
            throw new UnauthorizedException('Identifiants IA invalides');
        }

        if (!salle.isActive) {
            throw new UnauthorizedException('Cette salle est désactivée');
        }

        const jwtSecret = process.env.AI_DEVICE_JWT_SECRET;

        if (!jwtSecret) {
            throw new InternalServerErrorException(
                'Configuration du service IA manquante',
            );
        }

        const accessToken = await this.jwtService.signAsync(
            {
                sub: salle.id,
                aiDeviceId: salle.aiDeviceId,
                type: 'ai_device',
                institutId: salle.institutId,
            },
            {
                secret: jwtSecret,
                expiresIn: '1h',
            },
        );

        salle.aiDeviceStatus = 'online';
        salle.aiDeviceLastSeen = new Date();
        await this.salleRepository.save(salle);

        return {
            accessToken,
            tokenType: 'Bearer',
            expiresIn: 3600,
            salleId: salle.id,
        };
    }



    async getActiveSessionForSalle(salleId: number) {
        // Heure et jour actuels en Tunisie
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

        // Recherche du cours actif dans cette salle
        const emploi = await this.emploiRepository
            .createQueryBuilder('emploi')
            .leftJoinAndSelect('emploi.salle', 'salle')
            .leftJoinAndSelect('emploi.classe', 'classe')
            .leftJoinAndSelect('emploi.enseignant', 'enseignant')
            .where('salle.id = :salleId', { salleId })
            .andWhere('emploi.jour = :jour', {
                jour: jourCapitalise,
            })
            .andWhere('emploi.heureDebut <= :heure', { heure })
            .andWhere('emploi.heureFin > :heure', { heure })
            .getOne();

        if (!emploi) {
            return {
                active: false,
                message: 'Aucun cours actuellement dans cette salle',
            };
        }

        if (!emploi.classeId || !emploi.classe) {
            return {
                active: false,
                message: 'Ce cours ne possède pas de classe associée',
            };
        }

        // Récupération des étudiants de la classe
        const etudiants = await this.etudiantRepository
            .createQueryBuilder('etudiant')
            .select([
                'etudiant.id',
                'etudiant.nom',
                'etudiant.prenom',
                'etudiant.photo',
                'etudiant.classeId',
            ])
            .where('etudiant.classeId = :classeId', {
                classeId: emploi.classeId,
            })
            .andWhere('etudiant.institutId = :institutId', {
                institutId: emploi.institutId,
            })
            .getMany();

        return {
            active: true,
            salleId,
            emploiId: emploi.id,
            matiere: emploi.matiere,
            type: emploi.type,
            jour: emploi.jour,
            heureDebut: emploi.heureDebut,
            heureFin: emploi.heureFin,
            classe: {
                id: emploi.classe.id,
                nom: emploi.classe.nom,
            },
            enseignant: {
                id: emploi.enseignant.id,
                nom: emploi.enseignant.nom,
                prenom: emploi.enseignant.prenom,
            },
            nombreEtudiants: etudiants.length,
            etudiants,
        };
    }


    async getActiveSessionsForInstitut(institutId: number) {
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

        // Récupérer toutes les séances actives de l'institut
        const emplois = await this.emploiRepository
            .createQueryBuilder('emploi')
            .leftJoinAndSelect('emploi.salle', 'salle')
            .leftJoinAndSelect('salle.camera', 'camera')
            .leftJoinAndSelect('emploi.classe', 'classe')
            .leftJoinAndSelect('emploi.enseignant', 'enseignant')
            .where('salle.institutId = :institutId', { institutId })
            .andWhere('salle.isActive = :active', { active: true })
            .andWhere('emploi.jour = :jour', {
                jour: jourCapitalise,
            })
            .andWhere('emploi.heureDebut <= :heure', { heure })
            .andWhere('emploi.heureFin > :heure', { heure })
            .getMany();

        const sessions = await Promise.all(
            emplois.map(async (emploi) => {
                if (
                    !emploi.salle ||
                    !emploi.classeId ||
                    !emploi.classe
                ) {
                    return null;
                }

                const etudiants = await this.etudiantRepository
                    .createQueryBuilder('etudiant')
                    .select([
                        'etudiant.id',
                        'etudiant.nom',
                        'etudiant.prenom',
                        'etudiant.photo',
                        'etudiant.classeId',
                    ])
                    .where('etudiant.classeId = :classeId', {
                        classeId: emploi.classeId,
                    })
                    .andWhere('etudiant.institutId = :institutId', {
                        institutId,
                    })
                    .getMany();

                const camera = emploi.salle.camera;

                return {
                    active: true,
                    salleId: emploi.salle.id,
                    emploiId: emploi.id,
                    matiere: emploi.matiere,
                    type: emploi.type,
                    jour: emploi.jour,
                    heureDebut: emploi.heureDebut,
                    heureFin: emploi.heureFin,

                    classe: {
                        id: emploi.classe.id,
                        nom: emploi.classe.nom,
                    },

                    enseignant: emploi.enseignant
                        ? {
                            id: emploi.enseignant.id,
                            nom: emploi.enseignant.nom,
                            prenom: emploi.enseignant.prenom,
                        }
                        : null,

                    camera: camera
                        ? {
                            id: camera.id,
                            nom: camera.nom,
                            type: camera.type,
                            urlStream: camera.urlStream,
                            statut: camera.statut,
                            etat: camera.etat,
                        }
                        : null,

                    nombreEtudiants: etudiants.length,
                    etudiants,
                };
            }),
        );

        return {
            institutId,
            nombreSessionsActives: sessions.filter(Boolean).length,
            sessions: sessions.filter(Boolean),
        };
    }


}
