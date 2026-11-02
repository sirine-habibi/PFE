import { Injectable, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Emploi } from '../emploi/emploi.entity';
import { Etudiant } from '../etudiants/etudiant.entity';

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const TYPES = ['cours', 'td', 'tp'];

// "Mardi", "mardi " ou avec accents -> index 0..5 (-1 si inconnu, ex. dimanche)
const indexJour = (jour: string): number =>
    JOURS.indexOf(
        (jour ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase(),
    );

const hhmm = (t: string): string => (t ?? '').slice(0, 5);

@Injectable()
export class EnseignantService {
    constructor(
        @InjectRepository(Emploi)
        private readonly emploiRepo: Repository<Emploi>,
        @InjectRepository(Etudiant)
        private readonly etudiantRepo: Repository<Etudiant>,
    ) { }

    // Créneaux réels de l'enseignant (pauses et lignes sans matière ignorées)
    private async creneaux(enseignantId: number): Promise<Emploi[]> {
        const liste = await this.emploiRepo.find({
            where: { enseignant: { id: enseignantId } },
            order: { heureDebut: 'ASC' },
        });
        return liste.filter(
            (e) => !!e.matiere && (e.type ?? '').toLowerCase() !== 'pause',
        );
    }

    async getEmploi(enseignantId: number) {
        const liste = await this.creneaux(enseignantId);
        return liste
            .map((e) => {
                const type = (e.type ?? 'Cours').toLowerCase();
                return {
                    id: e.id,
                    classeId: e.classe?.id ?? null,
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

    async getClasses(enseignantId: number) {
        const liste = await this.creneaux(enseignantId);
        const parClasse = new Map<
            number,
            { id: number; nom: string; filiere: string; matieres: Set<string>; nbSeances: number }
        >();

        for (const e of liste) {
            if (!e.classe) continue;
            const existante = parClasse.get(e.classe.id) ?? {
                id: e.classe.id,
                nom: e.classe.nom,
                filiere: e.classe.departement?.nom ?? e.classe.niveau ?? '',
                matieres: new Set<string>(),
                nbSeances: 0,
            };
            existante.matieres.add(e.matiere as string);
            existante.nbSeances += 1;
            parClasse.set(e.classe.id, existante);
        }

        return [...parClasse.values()].map((c) => ({
            ...c,
            matieres: [...c.matieres],
        }));
    }
    async getEtudiants(enseignantId: number, classeId: number) {
        // l'enseignant ne voit que les classes où il a un créneau
        const nb = await this.emploiRepo.count({
            where: { enseignant: { id: enseignantId }, classeId },
        });
        if (!nb) throw new ForbiddenException("Cette classe ne fait pas partie de vos classes");

        // champs choisis explicitement : on ne renvoie jamais le token d'invitation
        return this.etudiantRepo.find({
            where: { classeId },
            select: { id: true, nom: true, prenom: true, email: true, identifiant: true, photo: true, statut: true },
            order: { nom: 'ASC' },
        });
    }
}