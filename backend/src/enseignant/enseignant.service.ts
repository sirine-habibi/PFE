
import { Injectable, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Emploi } from '../emploi/emploi.entity';
import { Etudiant } from '../etudiants/etudiant.entity';
import { AnnotationIA } from '../annotations-ia/annotation-ia.entity';
import { DetectionPosture } from '../annotations-ia/detection-posture.entity';

const JOURS = [
    'lundi',
    'mardi',
    'mercredi',
    'jeudi',
    'vendredi',
    'samedi',
];

const TYPES = ['cours', 'td', 'tp'];

const indexJour = (jour: string): number =>
    JOURS.indexOf(
        (jour ?? '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim()
            .toLowerCase(),
    );

const hhmm = (t: string): string => (t ?? '').slice(0, 5);

@Injectable()
export class EnseignantService {
    constructor(
        @InjectRepository(Emploi)
        private readonly emploiRepo: Repository<Emploi>,

        @InjectRepository(Etudiant)
        private readonly etudiantRepo: Repository<Etudiant>,

        @InjectRepository(AnnotationIA)
        private readonly annotationRepo: Repository<AnnotationIA>,

        @InjectRepository(DetectionPosture)
        private readonly postureRepo: Repository<DetectionPosture>,
    ) { }

    // Récupération des vrais créneaux de l'enseignant
    private async creneaux(enseignantId: number): Promise<Emploi[]> {
        const liste = await this.emploiRepo.find({
            where: {
                enseignant: { id: enseignantId },
            },
            relations: ['salle', 'classe', 'classe.departement'],
            order: {
                heureDebut: 'ASC',
            },
        });

        return liste.filter(
            (e) =>
                !!e.matiere &&
                (e.type ?? '').trim().toLowerCase() !== 'pause',
        );
    }

    // Emploi du temps
    async getEmploi(enseignantId: number) {
        const liste = await this.creneaux(enseignantId);

        return liste
            .map((e) => {
                const type = (e.type ?? 'Cours').toLowerCase();

                return {
                    id: e.id,
                    classeId: e.classe?.id ?? e.classeId ?? null,
                    salleId: e.salle?.id ?? null,
                    jour: indexJour(e.jour),
                    debut: hhmm(e.heureDebut),
                    fin: hhmm(e.heureFin),
                    matiere: e.matiere,
                    classe: e.classe?.nom ?? '—',
                    salle: e.salle?.nom ?? '—',
                    type: TYPES.includes(type) ? type : 'cours',
                };
            })
            .filter((s) => s.jour >= 0);
    }

    // Classes de l'enseignant
    async getClasses(enseignantId: number) {
        const liste = await this.creneaux(enseignantId);

        const parClasse = new Map<
            number,
            {
                id: number;
                nom: string;
                filiere: string;
                matieres: Set<string>;
                nbSeances: number;
            }
        >();

        for (const e of liste) {
            const classeId = e.classe?.id ?? e.classeId;
            if (!classeId || !e.classe) continue;

            const existante = parClasse.get(classeId) ?? {
                id: classeId,
                nom: e.classe.nom,
                filiere:
                    e.classe.departement?.nom ??
                    e.classe.niveau ??
                    '',
                matieres: new Set<string>(),
                nbSeances: 0,
            };

            existante.matieres.add(e.matiere as string);
            existante.nbSeances += 1;

            parClasse.set(classeId, existante);
        }

        return [...parClasse.values()].map((c) => ({
            ...c,
            matieres: [...c.matieres],
        }));
    }

    // Étudiants d'une classe autorisée
    async getEtudiants(enseignantId: number, classeId: number) {
        const nb = await this.emploiRepo.count({
            where: {
                enseignant: { id: enseignantId },
                classeId,
            },
        });

        if (!nb) {
            throw new ForbiddenException(
                "Cette classe ne fait pas partie de vos classes",
            );
        }

        return this.etudiantRepo.find({
            where: { classeId },
            select: {
                id: true,
                nom: true,
                prenom: true,
                email: true,
                identifiant: true,
                cin: true,
                photo: true,
                statut: true,
            },
            order: {
                nom: 'ASC',
            },
        });
    }
    // Historique des détections IA d'un étudiant pendant une séance
    async getHistoriqueEtudiant(
        enseignantId: number,
        classeId: number,
        etudiantId: number,
        emploiId: number,
    ) {
        const emploi = await this.emploiRepo.findOne({
            where: {
                id: emploiId,
                enseignant: { id: enseignantId },
                classeId,
            },
        });

        if (!emploi) {
            throw new ForbiddenException(
                "Cette séance ne vous appartient pas ou ne correspond pas à cette classe.",
            );
        }

        const etudiant = await this.etudiantRepo.findOne({
            where: {
                id: etudiantId,
                classeId,
            },
            select: {
                id: true,
                nom: true,
                prenom: true,
            },
        });

        if (!etudiant) {
            throw new ForbiddenException(
                "Cet étudiant ne fait pas partie de cette classe.",
            );
        }

        const annotations = await this.annotationRepo.find({
            where: {
                etudiantId,
                emploiId,
            },
            order: {
                dateDetection: 'ASC',
            },
        });
        const postures = await this.postureRepo.find({
            where: {
                etudiantId,
                emploiId,
            },
            order: {
                dateDetection: 'ASC',
            },
        });
        return {
            etudiant,
            emploiId,
            total: annotations.length,
            detections: annotations,
            totalPostures: postures.length,
            postures,
        };
    }
    // Heure et jour actuels selon le fuseau horaire tunisien
    private getTempsTunisie() {
        const maintenant = new Date();

        const parties = new Intl.DateTimeFormat('fr-FR', {
            timeZone: 'Africa/Tunis',
            weekday: 'long',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
        }).formatToParts(maintenant);

        const obtenir = (type: string) =>
            parties.find((p) => p.type === type)?.value ?? '';

        return {
            jour: obtenir('weekday'),
            heure: `${obtenir('hour')}:${obtenir('minute')}`,
        };
    }

    // Séance active + classe + salle + étudiants
    async getSeanceActive(enseignantId: number) {
        const temps = this.getTempsTunisie();

        const jourActuel = indexJour(temps.jour);
        const heureActuelle = temps.heure;

        const liste = await this.creneaux(enseignantId);

        const seancesActives = liste.filter((e) => {
            const jour = indexJour(e.jour);
            const debut = hhmm(e.heureDebut);
            const fin = hhmm(e.heureFin);

            return (
                jour === jourActuel &&
                heureActuelle >= debut &&
                heureActuelle < fin &&
                !!(e.classe?.id ?? e.classeId)
            );
        });

        if (seancesActives.length === 0) {
            return {
                seanceActive: false,
                message: 'Aucune séance active actuellement',
                jour: temps.jour,
                heure: heureActuelle,
                seance: null,
                etudiants: [],
            };
        }

        // Si plusieurs créneaux correspondent, on prend celui
        // qui commence le plus tôt.
        const e = seancesActives.sort((a, b) =>
            hhmm(a.heureDebut).localeCompare(hhmm(b.heureDebut)),
        )[0];

        const classeId = e.classe?.id ?? e.classeId;

        if (!classeId) {
            return {
                seanceActive: false,
                message: 'La séance active ne possède pas de classe',
                seance: null,
                etudiants: [],
            };
        }

        const etudiants = await this.getEtudiants(
            enseignantId,
            classeId,
        );

        return {
            seanceActive: true,
            jour: temps.jour,
            heure: heureActuelle,

            seance: {
                id: e.id,
                matiere: e.matiere,
                type: e.type,
                debut: hhmm(e.heureDebut),
                fin: hhmm(e.heureFin),

                classeId,
                classe: e.classe?.nom ?? '—',

                salleId: e.salle?.id ?? null,
                salle: e.salle?.nom ?? '—',
            },

            nombreEtudiants: etudiants.length,
            etudiants,
        };
    }
}
