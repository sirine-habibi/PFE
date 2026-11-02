import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThanOrEqual, Repository } from 'typeorm';
import { Emploi } from '../emploi/emploi.entity';
import { LectureCapteur } from '../capteurs/entities/lecture-capteur.entity';
import { AlerteCapteur } from '../capteurs/entities/alerte-capteur.entity';
import { SeuilCapteur } from '../capteurs/entities/seuil-capteur.entity';

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

// Même logique que EnseignantService : "Mardi" -> 1, inconnu (dimanche) -> -1
const indexJour = (jour: string): number =>
    JOURS.indexOf(
        (jour ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase(),
    );

// Capteur affiché dans le dashboard -> clé stockée dans lectures_capteurs
const CAPTEURS_DB: Record<string, string> = {
    temperature: 'temperature',
    luminosite: 'luminosite',
    bruit: 'audio_peak_to_peak',
};

const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const arrondi = (v: number) => Math.round(v * 10) / 10;

// Applique "08:30" ou "08:30:00" sur la date donnée
function appliquerHeure(base: Date, heure: string): Date {
    const d = new Date(base);
    const [h, m] = String(heure ?? '0:0').split(':').map(Number);
    d.setHours(h, m || 0, 0, 0);
    return d;
}

@Injectable()
export class DashboardService {
    constructor(
        @InjectRepository(Emploi) private readonly emploiRepo: Repository<Emploi>,
        @InjectRepository(LectureCapteur) private readonly lectureRepo: Repository<LectureCapteur>,
        @InjectRepository(AlerteCapteur) private readonly alerteRepo: Repository<AlerteCapteur>,
        @InjectRepository(SeuilCapteur) private readonly seuilRepo: Repository<SeuilCapteur>,
    ) { }

    async getDashboard(enseignantId: number) {
        const now = new Date();

        // Créneaux réels de l'enseignant (pauses et lignes sans matière ignorées)
        const liste = await this.emploiRepo.find({
            where: { enseignant: { id: enseignantId } },
        });
        const emplois = liste.filter(
            (e) => !!e.matiere && (e.type ?? '').toLowerCase() !== 'pause',
        );

        // ---- Dernier créneau terminé (semaine type répétée) ----
        const aujourdhui = (now.getDay() + 6) % 7; // lundi = 0
        let dernier: { e: Emploi; debut: Date; fin: Date } | null = null;

        for (const e of emplois) {
            const idx = indexJour(e.jour);
            if (idx < 0) continue;

            const jourBase = new Date(now);
            jourBase.setDate(now.getDate() - ((aujourdhui - idx + 7) % 7));

            const fin = appliquerHeure(jourBase, e.heureFin as string);
            if (fin > now) fin.setDate(fin.getDate() - 7); // pas encore terminé : semaine d'avant
            const debut = appliquerHeure(fin, e.heureDebut as string);

            if (!dernier || fin > dernier.fin) dernier = { e, debut, fin };
        }

        // ---- Dernière séance + mesures IoT de sa salle ----
        let derniereSeance: any = null;
        if (dernier) {
            const salleId = dernier.e.salle?.id;
            const capteurs = salleId
                ? await this.moyennesCapteurs(salleId, dernier.debut, dernier.fin)
                : { temperature: null, luminosite: null, bruit: null, statuts: {} };

            derniereSeance = {
                matiere: dernier.e.matiere,
                classe: dernier.e.classe?.nom ?? null,
                salle: dernier.e.salle?.nom ?? null,
                date: dernier.fin.toLocaleDateString('fr-FR'),
                attention: null, // à remplir avec les résultats IA
                courbe: [],      // à remplir avec les résultats IA
                capteurs,
            };
        }

        // ---- Alertes IoT non résolues des salles de l'enseignant (7 jours) ----
        const salleIds = [
            ...new Set(
                emplois.map((e) => e.salle?.id).filter((id): id is number => id != null),
            ),
        ];

        let alertes: any[] = [];
        if (salleIds.length) {
            const depuis = new Date(now);
            depuis.setDate(now.getDate() - 7);

            const rows = await this.alerteRepo.find({
                where: { salleId: In(salleIds), resolue: false, createdAt: MoreThanOrEqual(depuis) },
                order: { createdAt: 'DESC' },
                take: 10,
            });

            alertes = rows.map((a) => ({
                id: a.id,
                tone: 'warn',
                texte: `${a.capteurLabel} hors seuil en ${a.salleNom} (${arrondi(a.valeur)} ${a.unite})`.trim(),
                heure: hhmm(a.createdAt),
            }));
        }

        return {
            attention: null,   // IA
            tendance: null,    // IA
            repartition: null, // IA
            classes: [],       // IA
            alertes,
            derniereSeance,
        };
    }

    // Moyenne de chaque capteur pendant le créneau + statut par rapport aux seuils
    private async moyennesCapteurs(salleId: number, debut: Date, fin: Date) {
        const rows = await this.lectureRepo
            .createQueryBuilder('l')
            .select('l.capteur', 'capteur')
            .addSelect('AVG(l.valeur)', 'moy')
            .where('l.salleId = :salleId', { salleId })
            .andWhere('l.timestamp BETWEEN :debut AND :fin', { debut, fin })
            .groupBy('l.capteur')
            .getRawMany();

        const seuils = await this.seuilRepo.find({ where: { actif: true } });
        const resultat: any = { temperature: null, luminosite: null, bruit: null, statuts: {} };

        for (const [cle, cleDb] of Object.entries(CAPTEURS_DB)) {
            const ligne = rows.find((r) => r.capteur === cleDb);
            if (!ligne || ligne.moy == null) continue;

            const valeur = arrondi(Number(ligne.moy));
            resultat[cle] = valeur;

            const s = seuils.find((x) => x.capteur === cleDb);
            const horsSeuil =
                !!s && ((s.min != null && valeur < s.min) || (s.max != null && valeur > s.max));
            resultat.statuts[cle] = horsSeuil ? 'warn' : 'ok';
        }

        return resultat;
    }
}