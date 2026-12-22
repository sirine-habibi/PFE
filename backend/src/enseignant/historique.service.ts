import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, MoreThanOrEqual, Repository } from 'typeorm';
import { Emploi } from '../emploi/emploi.entity';
import { LectureCapteur } from '../capteurs/entities/lecture-capteur.entity';
import { AlerteCapteur } from '../capteurs/entities/alerte-capteur.entity';
import { SeuilCapteur } from '../capteurs/entities/seuil-capteur.entity';
import { AnnotationIA } from '../annotations-ia/annotation-ia.entity';


const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const TYPES = ['cours', 'td', 'tp'];

const indexJour = (jour: string): number =>
    JOURS.indexOf(
        (jour ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase(),
    );

// Capteur affiché -> clé stockée dans lectures_capteurs
const CAPTEURS_DB: Record<string, string> = {
    temperature: 'temperature',
    luminosite: 'luminosite',
    bruit: 'audio_peak_to_peak',
};

const hhmm = (t: string) => (t ?? '').slice(0, 5);
const arrondi = (v: number) => Math.round(v * 10) / 10;
const cleJour = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function appliquerHeure(base: Date, heure: string): Date {
    const d = new Date(base);
    const [h, m] = String(heure ?? '0:0').split(':').map(Number);
    d.setHours(h, m || 0, 0, 0);
    return d;
}
function genererConclusionGlobale(
    attention: number | null,
    capteurs: {
        temperature: number | null;
        luminosite: number | null;
        bruit: number | null;
        statuts: Record<string, string>;
    },
) {
    if (attention === null) {
        return {
            niveau: 'INDETERMINE',
            message: 'Données IA insuffisantes pour évaluer l’attention globale.',
            facteursPossibles: [],
        };
    }

    let niveau = 'BONNE';

    if (attention < 40) {
        niveau = 'FAIBLE';
    } else if (attention < 70) {
        niveau = 'MOYENNE';
    }

    const facteursPossibles: string[] = [];

    if (capteurs.statuts.bruit === 'warn') {
        facteursPossibles.push('Niveau sonore hors seuil configuré');
    }
    if (capteurs.statuts.temperature === 'warn') {
        facteursPossibles.push('Température hors seuil configuré');
    }
    if (capteurs.statuts.luminosite === 'warn') {
        facteursPossibles.push('Luminosité hors seuil configuré');
    }

    const message =
        niveau === 'FAIBLE'
            ? 'Attention globale faible dans la classe.'
            : niveau === 'MOYENNE'
                ? 'Attention globale moyenne dans la classe.'
                : 'Attention globale bonne dans la classe.';

    return { niveau, message, facteursPossibles };
}
@Injectable()
export class HistoriqueService {
    constructor(
        @InjectRepository(Emploi) private readonly emploiRepo: Repository<Emploi>,
        @InjectRepository(LectureCapteur) private readonly lectureRepo: Repository<LectureCapteur>,
        @InjectRepository(AlerteCapteur) private readonly alerteRepo: Repository<AlerteCapteur>,
        @InjectRepository(SeuilCapteur) private readonly seuilRepo: Repository<SeuilCapteur>,
        @InjectRepository(AnnotationIA)
        private readonly annotationRepo: Repository<AnnotationIA>,
    ) { }

    async getHistorique(enseignantId: number, jours = 30, classeId?: number) {
        const nbJours = Math.min(Math.max(jours || 30, 1), 90);
        const now = new Date();

        // Créneaux réels de l'enseignant (pauses et lignes sans matière ignorées)
        const liste = await this.emploiRepo.find({
            where: { enseignant: { id: enseignantId } },
        });
        const emplois = liste.filter(
            (e) =>
                !!e.matiere &&
                (e.type ?? '').toLowerCase() !== 'pause' &&
                indexJour(e.jour) >= 0 &&
                (!classeId || e.classe?.id === classeId),
        );

        // ---- Occurrences passées de la semaine type sur la période ----
        const occurrences: { e: Emploi; debut: Date; fin: Date }[] = [];
        for (let i = 0; i < nbJours; i++) {
            const jour = new Date(now);
            jour.setDate(now.getDate() - i);
            const idx = (jour.getDay() + 6) % 7; // lundi = 0

            for (const e of emplois) {
                if (indexJour(e.jour) !== idx) continue;
                const debut = appliquerHeure(jour, e.heureDebut as string);
                const fin = appliquerHeure(jour, e.heureFin as string);
                if (fin > now) continue; // séance pas encore terminée
                occurrences.push({ e, debut, fin });
            }
        }
        occurrences.sort((a, b) => b.fin.getTime() - a.fin.getTime());
        const retenues = occurrences.slice(0, 100);
        if (!retenues.length) return [];

        // ---- Alertes IoT de la période pour les salles concernées ----
        const salleIds = [
            ...new Set(
                retenues.map((o) => o.e.salle?.id).filter((id): id is number => id != null),
            ),
        ];
        const depuis = new Date(now);
        depuis.setDate(now.getDate() - nbJours);
        depuis.setHours(0, 0, 0, 0);

        const alertes = salleIds.length
            ? await this.alerteRepo.find({
                where: { salleId: In(salleIds), createdAt: MoreThanOrEqual(depuis) },
            })
            : [];

        const seuils = await this.seuilRepo.find({ where: { actif: true } });

        // ---- Construction de chaque séance ----
        return Promise.all(
            retenues.map(async ({ e, debut, fin }) => {
                const salleId = e.salle?.id;
                const capteurs = salleId
                    ? await this.moyennesCapteurs(salleId, debut, fin, seuils)
                    : { temperature: null, luminosite: null, bruit: null, statuts: {} };

                const nbAlertes = alertes.filter(
                    (a) => a.salleId === salleId && a.createdAt >= debut && a.createdAt <= fin,
                ).length;
                // ---- Statistiques IA de la séance ----
                const annotations = await this.annotationRepo.find({
                    where: {
                        emploiId: e.id,
                        dateDetection: Between(debut, fin),
                    },
                });

                const repartition = {
                    ATTENTIF: 0,
                    DISTRAIT: 0,
                    SOMNOLENT: 0,
                    INDETERMINE: 0,
                };

                annotations.forEach((a) => {
                    repartition[a.etatAttention]++;
                });

                const totalConnu =
                    repartition.ATTENTIF +
                    repartition.DISTRAIT +
                    repartition.SOMNOLENT;

                const attention =
                    totalConnu > 0
                        ? arrondi((repartition.ATTENTIF / totalConnu) * 100)
                        : null;

                // Part des échantillons où l'état a pu être déterminé
                const couverture =
                    annotations.length > 0
                        ? arrondi((totalConnu / annotations.length) * 100)
                        : 0;
                const conclusionGlobale = genererConclusionGlobale(
                    attention,
                    capteurs,
                );
                const type = (e.type ?? 'cours').toLowerCase();
                return {
                    id: `${e.id}-${cleJour(fin)}`,
                    date: fin.toLocaleDateString('fr-FR'),
                    debut: hhmm(e.heureDebut as string),
                    fin: hhmm(e.heureFin as string),
                    matiere: e.matiere,
                    classeId: e.classe?.id ?? null,
                    classe: e.classe?.nom ?? '—',
                    salle: e.salle?.nom ?? '—',
                    type: TYPES.includes(type) ? type : 'cours',
                    capteurs,
                    nbAlertes,
                    attention,
                    couverture,
                    repartition,
                    conclusionGlobale,
                };
            }),
        );
    }

    private async moyennesCapteurs(salleId: number, debut: Date, fin: Date, seuils: SeuilCapteur[]) {
        const rows = await this.lectureRepo
            .createQueryBuilder('l')
            .select('l.capteur', 'capteur')
            .addSelect('AVG(l.valeur)', 'moy')
            .where('l.salleId = :salleId', { salleId })
            .andWhere('l.timestamp BETWEEN :debut AND :fin', { debut, fin })
            .groupBy('l.capteur')
            .getRawMany();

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