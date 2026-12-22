import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not, IsNull } from 'typeorm';
import { User } from '../users/users.entity';
import { Salle } from '../salles/salle.entity';
import { Camera } from '../cameras/camera.entity';
import { Classe } from '../classes/classe.entity';
import { Departement } from '../departements/departement.entity';
import { Etudiant } from '../etudiants/etudiant.entity';
import { ChatGateway } from '../messages/chat.gateway';
import { Between } from 'typeorm';
import { Emploi } from '../emploi/emploi.entity';
import { AnnotationIA } from '../annotations-ia/annotation-ia.entity';

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(User) private userRepo: Repository<User>,
    @InjectRepository(Salle) private salleRepo: Repository<Salle>,
    @InjectRepository(Camera) private cameraRepo: Repository<Camera>,
    @InjectRepository(Classe) private classeRepo: Repository<Classe>,
    @InjectRepository(Departement) private deptRepo: Repository<Departement>,
    @InjectRepository(Etudiant) private etudiantRepo: Repository<Etudiant>,
    private readonly chatGateway: ChatGateway,
    @InjectRepository(Emploi)
    private emploiRepo: Repository<Emploi>,

    @InjectRepository(AnnotationIA)
    private annotationRepo: Repository<AnnotationIA>,
  ) { }

  async getStats(institutId: number) {
    // --- ENSEIGNANTS ---
    const totalEnseignants = await this.userRepo.count({
      where: { role: 'enseignant', institut: { id: institutId } },
    });
    const enseignantsActifs = await this.userRepo.count({
      where: { role: 'enseignant', institut: { id: institutId }, lastLogin: Not(IsNull()) },
    });

    // --- RESPONSABLES ---
    const totalResponsables = await this.userRepo.count({
      where: { role: 'responsable', institut: { id: institutId } },
    });
    const responsablesActifs = await this.userRepo.count({
      where: { role: 'responsable', institut: { id: institutId }, lastLogin: Not(IsNull()) },
    });

    // --- CAMÉRAS ---

    const toutes = await this.cameraRepo.find({
      where: { institutId },
      relations: ['salle'],
    });

    const camerasAffectees = toutes.filter((c) => c.salle !== null && c.salle !== undefined).length;
    const camerasNonAffectees = toutes.filter((c) => !c.salle).length;
    const camerasFonctionnelles = toutes.filter((c) => c.etat !== 'panne').length;
    const totalCameras = toutes.length;
    const camerasEnPanne = toutes.filter((c) => c.etat === 'panne').length;

    // --- SALLES ---
    const totalSalles = await this.salleRepo.count({ where: { institutId } });

    // --- DÉPARTEMENTS ---
    const totalDepartements = await this.deptRepo.count({ where: { institut: { id: institutId } } });

    // --- CLASSES PAR NIVEAU ---
    const classesRaw = await this.classeRepo
      .createQueryBuilder('c')
      .select('c.niveau', 'niveau')
      .addSelect('COUNT(c.id)', 'count')
      .where('c.institutId = :institutId', { institutId })
      .groupBy('c.niveau')
      .getRawMany();

    const niveauxOrdre = ['Licence 1', 'Licence 2', 'Licence 3', 'Master 1', 'Master 2', 'Doctorat'];
    const classesParNiveau = niveauxOrdre.map((niveau) => {
      const found = classesRaw.find((c) => c.niveau === niveau);
      return { niveau, count: found ? Number(found.count) : 0 };
    });
    const totalClasses = classesRaw.reduce((sum, c) => sum + Number(c.count), 0);

    // --- ÉTUDIANTS ---
    const totalEtudiants = await this.etudiantRepo.count({ where: { institutId } });
    const onlineUsers = this.chatGateway.getOnlineUsers();
    const supervisionClasses = await this.getSupervisionClasses(institutId);
    return {
      enseignants: { total: totalEnseignants, actifs: enseignantsActifs, inactifs: totalEnseignants - enseignantsActifs },
      responsables: { total: totalResponsables, actifs: responsablesActifs, inactifs: totalResponsables - responsablesActifs },
      cameras: {
        total: totalCameras,
        affectees: camerasAffectees,
        nonAffectees: camerasNonAffectees,
        fonctionnelles: camerasFonctionnelles,
        enPanne: camerasEnPanne,
      },
      salles: { total: totalSalles },
      departements: { total: totalDepartements },
      classes: { total: totalClasses, parNiveau: classesParNiveau },
      etudiants: { total: totalEtudiants },
      onlineUsers,
      supervisionClasses,
    };
  }


  async getSupervisionClasses(institutId: number) {
    const now = new Date();
    const depuis = new Date(now);
    depuis.setDate(now.getDate() - 30);

    const emplois = await this.emploiRepo.find({
      where: { institutId },
      relations: ['enseignant', 'classe', 'salle'],
    });

    const emploisValides = emplois.filter(
      (e) =>
        e.classe &&
        e.matiere &&
        (e.type ?? '').toLowerCase() !== 'pause' &&
        this.indexJour(e.jour) >= 0,
    );

    const occurrences: {
      emploi: Emploi;
      debut: Date;
      fin: Date;
    }[] = [];

    for (let i = 0; i < 30; i++) {
      const jour = new Date(now);
      jour.setDate(now.getDate() - i);

      const index = (jour.getDay() + 6) % 7;

      for (const emploi of emploisValides) {
        if (this.indexJour(emploi.jour) !== index) continue;

        const debut = this.appliquerHeure(jour, emploi.heureDebut);
        const fin = this.appliquerHeure(jour, emploi.heureFin);

        if (fin > now || debut < depuis) continue;

        occurrences.push({ emploi, debut, fin });
      }
    }

    occurrences.sort((a, b) => b.fin.getTime() - a.fin.getTime());

    const supervisionClasses = await Promise.all(
      occurrences.slice(0, 100).map(async ({ emploi, debut, fin }) => {
        const annotations = await this.annotationRepo.find({
          where: {
            emploiId: emploi.id,
            dateDetection: Between(debut, fin),
          },
        });

        // Pour cette première version, on affiche uniquement les séances
        // qui possèdent au moins une annotation IA.
        if (!annotations.length) return null;

        const repartition = {
          ATTENTIF: 0,
          DISTRAIT: 0,
          SOMNOLENT: 0,
          INDETERMINE: 0,
        };

        annotations.forEach((annotation) => {
          repartition[annotation.etatAttention]++;
        });

        const totalConnu =
          repartition.ATTENTIF +
          repartition.DISTRAIT +
          repartition.SOMNOLENT;

        const attention =
          totalConnu > 0
            ? Math.round((repartition.ATTENTIF / totalConnu) * 100)
            : null;

        // Part des échantillons où l'état a pu être déterminé
        const couverture = Math.round((totalConnu / annotations.length) * 100);

        const capteurs = {
          temperature: null,
          luminosite: null,
          bruit: null,
          statuts: {},
        };

        const conclusionGlobale = this.genererConclusionGlobale(
          attention,
          capteurs,
        );

        return {
          emploiId: emploi.id,
          date: fin.toLocaleDateString('fr-FR'),
          debut: emploi.heureDebut.slice(0, 5),
          fin: emploi.heureFin.slice(0, 5),
          matiere: emploi.matiere,
          classeId: emploi.classe?.id ?? null,
          classe: emploi.classe?.nom ?? '—',
          enseignant: emploi.enseignant
            ? `${emploi.enseignant.prenom} ${emploi.enseignant.nom}`
            : '—',
          salle: emploi.salle?.nom ?? '—',
          totalAnnotations: annotations.length,
          repartition,
          attention,
          couverture,
          conclusionGlobale,
        };
      }),
    );

    return supervisionClasses.filter((seance) => seance !== null);
  }

  private indexJour(jour: string): number {
    const jours = [
      'lundi',
      'mardi',
      'mercredi',
      'jeudi',
      'vendredi',
      'samedi',
      'dimanche',
    ];

    return jours.indexOf(
      (jour ?? '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, ''),
    );
  }

  private appliquerHeure(date: Date, heure: string): Date {
    const resultat = new Date(date);
    const [h, m, s] = heure.split(':').map(Number);

    resultat.setHours(h || 0, m || 0, s || 0, 0);
    return resultat;
  }

  private genererConclusionGlobale(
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
}