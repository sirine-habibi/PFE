import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, MoreThanOrEqual, Repository } from 'typeorm';
import { Emploi } from '../emploi/emploi.entity';
import { LectureCapteur } from '../capteurs/entities/lecture-capteur.entity';
import { AlerteCapteur } from '../capteurs/entities/alerte-capteur.entity';
import { SeuilCapteur } from '../capteurs/entities/seuil-capteur.entity';
import { AnnotationIA } from '../annotations-ia/annotation-ia.entity';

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
function calculerStatistiquesIA(annotations: AnnotationIA[]) {
    const total = annotations.length;

    const compte = {
        ATTENTIF: 0,
        DISTRAIT: 0,
        SOMNOLENT: 0,
        INDETERMINE: 0,
    };

    for (const annotation of annotations) {
        compte[annotation.etatAttention]++;
    }

    const determinate = total - compte.INDETERMINE;

    return {
        attention: determinate > 0
            ? arrondi((compte.ATTENTIF / determinate) * 100)
            : null,

        // Part des échantillons où l'état a pu être déterminé (fiabilité du score)
        couverture: total ? arrondi((determinate / total) * 100) : 0,

        repartition: {
            attentif: total ? arrondi(compte.ATTENTIF / total * 100) : 0,
            distrait: total ? arrondi(compte.DISTRAIT / total * 100) : 0,
            somnolent: total ? arrondi(compte.SOMNOLENT / total * 100) : 0,
            indetermine: total ? arrondi(compte.INDETERMINE / total * 100) : 0,
        },

        totalAnnotations: total,
    };
}

function calculerCourbeAttention(annotations: AnnotationIA[]) {
    if (annotations.length === 0) return [];

    const premiereDate = Math.min(
        ...annotations.map(a => new Date(a.dateDetection).getTime())
    );

    const groupes = new Map<number, AnnotationIA[]>();

    for (const annotation of annotations) {
        const date = new Date(annotation.dateDetection).getTime();
        const intervalle = Math.floor((date - premiereDate) / 10000);

        const groupe = groupes.get(intervalle) ?? [];
        groupe.push(annotation);
        groupes.set(intervalle, groupe);
    }

    return [...groupes.entries()]
        .sort(([a], [b]) => a - b)
        .map(([intervalle, groupe]) => ({
            temps: `${intervalle * 10}s`,
            attention: calculerStatistiquesIA(groupe).attention,
        }));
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

    return {
        niveau,
        message,
        facteursPossibles,
    };
}

@Injectable()
export class DashboardService {
    constructor(
        @InjectRepository(Emploi) private readonly emploiRepo: Repository<Emploi>,
        @InjectRepository(LectureCapteur) private readonly lectureRepo: Repository<LectureCapteur>,
        @InjectRepository(AlerteCapteur) private readonly alerteRepo: Repository<AlerteCapteur>,
        @InjectRepository(SeuilCapteur) private readonly seuilRepo: Repository<SeuilCapteur>,
        @InjectRepository(AnnotationIA) private readonly annotationRepo: Repository<AnnotationIA>,
    ) { }

    async getDashboard(enseignantId: number) {
        const now = new Date();

        // Créneaux réels de l'enseignant (pauses et lignes sans matière ignorées)
        const liste = await this.emploiRepo.find({
            where: { enseignant: { id: enseignantId } },
            relations: ['classe', 'salle'],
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
        // ---- Annotations IA de la dernière séance terminée ----
        let annotationsDerniereSeance: AnnotationIA[] = [];

        if (dernier) {
            annotationsDerniereSeance = await this.annotationRepo.find({
                where: {
                    emploiId: dernier.e.id,
                    dateDetection: Between(dernier.debut, dernier.fin),
                },
                order: {
                    dateDetection: 'ASC',
                },
            });
        }
        // ---- Dernière séance + mesures IoT de sa salle ----
        let derniereSeance: any = null;
        if (dernier) {
            const salleId = dernier.e.salle?.id;
            const capteurs = salleId
                ? await this.moyennesCapteurs(salleId, dernier.debut, dernier.fin)
                : { temperature: null, luminosite: null, bruit: null, statuts: {} };

            const statistiquesIA = calculerStatistiquesIA(
                annotationsDerniereSeance,
            );
            const conclusionGlobale = genererConclusionGlobale(
                statistiquesIA.attention,
                capteurs,
            );
            derniereSeance = {
                matiere: dernier.e.matiere,
                classe: dernier.e.classe?.nom ?? null,
                salle: dernier.e.salle?.nom ?? null,
                date: dernier.fin.toLocaleDateString('fr-FR'),
                attention: statistiquesIA.attention,
                repartition: statistiquesIA.repartition,
                totalAnnotations: statistiquesIA.totalAnnotations,
                courbe: calculerCourbeAttention(annotationsDerniereSeance),
                capteurs,
                conclusionGlobale,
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

        // ---- Annotations IA des 7 derniers jours ----
        const depuisIA = new Date(now);
        depuisIA.setDate(now.getDate() - 7);

        const emploiIds = emplois.map((e) => e.id);

        let annotationsRecentes: AnnotationIA[] = [];

        if (emploiIds.length > 0) {
            annotationsRecentes = await this.annotationRepo.find({
                where: {
                    emploiId: In(emploiIds),
                    dateDetection: MoreThanOrEqual(depuisIA),
                },
                order: {
                    dateDetection: 'ASC',
                },
            });
        }
        // ---- Statistiques globales IA ----
        const statistiquesGlobalesIA = calculerStatistiquesIA(
            annotationsRecentes,
        );
        console.log(
            'Dashboard enseignant :',
            JSON.stringify({
                totalAnnotations: annotationsRecentes.length,
                derniereAnnotation: annotationsRecentes.at(-1)?.dateDetection ?? null,
            }, null, 2)
        );


        // ---- Regroupement des annotations IA par classe ----
        const annotationsParClasse = new Map<number, AnnotationIA[]>();

        // Initialiser toutes les classes, même sans annotations
        for (const emploi of emplois) {
            const classeId = emploi.classeId;

            if (classeId == null) continue;

            if (!annotationsParClasse.has(classeId)) {
                annotationsParClasse.set(classeId, []);
            }
        }

        // Ajouter les annotations des 7 derniers jours
        for (const annotation of annotationsRecentes) {
            const emploi = emplois.find(e => e.id === annotation.emploiId);
            const classeId = emploi?.classeId;

            if (classeId == null) continue;

            annotationsParClasse.get(classeId)!.push(annotation);
        }

        // ---- Calcul de l'attention par classe ----
        const statistiquesParClasse = [...annotationsParClasse.entries()].map(
            ([classeId, annotations]) => {
                const emploi = emplois.find(e => e.classeId === classeId);
                const statistiques = calculerStatistiquesIA(annotations);

                return {
                    id: classeId,
                    nom: emploi?.classe?.nom ?? `Classe ${classeId}`,
                    attention: statistiques.attention,
                    totalAnnotations: statistiques.totalAnnotations,
                };
            },
        );

        return {
            attention: statistiquesGlobalesIA.attention,
            tendance: null,
            repartition: statistiquesGlobalesIA.repartition,
            totalAnnotations: statistiquesGlobalesIA.totalAnnotations,
            classes: statistiquesParClasse,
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