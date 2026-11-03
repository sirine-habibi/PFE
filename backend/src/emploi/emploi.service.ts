import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Emploi } from './emploi.entity';
import * as XLSX from 'xlsx';
import { User } from '../users/users.entity';
import { Salle } from '../salles/salle.entity';
import { Classe } from '../classes/classe.entity';
@Injectable()
export class EmploiService {
  private readonly joursAutorises = [
    'Lundi',
    'Mardi',
    'Mercredi',
    'Jeudi',
    'Vendredi',
    'Samedi',
  ];
  constructor(
    @InjectRepository(Emploi)
    private readonly emploiRepo: Repository<Emploi>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,

    @InjectRepository(Salle)
    private readonly salleRepo: Repository<Salle>,
    @InjectRepository(Classe)
    private readonly classeRepo: Repository<Classe>,
  ) { }

  /**
   * Créer un nouveau créneau avec gestion intelligente des pauses
   */

  async resolveIds(item: any, institutId: number) {
    const enseignants = await this.userRepo
      .createQueryBuilder("u")
      .leftJoin("u.institut", "i")
      .where("u.role = :role", {
        role: "enseignant",
      })
      .andWhere("i.id = :institutId", {
        institutId,
      })
      .getMany();

    const nomComplet = item.enseignantNom
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");

    const enseignant = enseignants.find((u) => {
      const p1 = `${u.prenom} ${u.nom}`.toLowerCase();
      const p2 = `${u.nom} ${u.prenom}`.toLowerCase();

      return (
        p1 === nomComplet ||
        p2 === nomComplet
      );
    });

    if (!enseignant) {
      throw new Error(`Enseignant introuvable : ${item.enseignantNom}`);
    }

    let salle: Salle | null = null;

    if (item.salleNom) {
      salle = await this.salleRepo
        .createQueryBuilder("s")
        .where("LOWER(TRIM(s.nom)) = LOWER(TRIM(:nom))", {
          nom: item.salleNom,
        })
        .andWhere("s.institutId = :institutId", {
          institutId,
        })
        .getOne();

      if (!salle) {
        throw new Error(`Salle introuvable : "${item.salleNom}"`);
      }
    }

    let classe: Classe | null = null;

    if (item.classeNom) {
      classe = await this.classeRepo
        .createQueryBuilder("c")
        .where("LOWER(TRIM(c.nom)) = LOWER(TRIM(:nom))", {
          nom: item.classeNom,
        })
        .andWhere("c.institutId = :institutId", {
          institutId,
        })
        .getOne();

      if (!classe) {
        throw new Error(`Classe introuvable : "${item.classeNom}"`);
      }
    }

    return {
      enseignantId: enseignant.id,
      salleId: salle?.id ?? null,
      classeId: classe?.id ?? null,
    };
  }
  async createCreneau(
    enseignantId: number,
    salleId: number | null,
    matiere: string,
    jour: string,
    heureDebut: string,
    heureFin: string,
    type: string,
    classeId: number | null,
    institutId: number,
  ) {
    // ─── SUPER LOG DE DEBUGGING ───
    console.log('=== BACKEND RECEIVES ===');
    console.log({
      enseignantId,
      salleId,
      matiere,
      jour,
      heureDebut,
      heureFin,
      type,
      classeId,
      institutId,
    });
    console.log('Types détectés :', {
      enseignantId: typeof enseignantId,
      salleId: typeof salleId,
      jour: typeof jour,
      classeId: typeof classeId,
    });

    this.validateRequiredFields(matiere, classeId, type);
    this.validateJour(jour);
    this.validateHoraire(heureDebut, heureFin);

    await this.validateRelations(enseignantId, salleId, classeId);
    this.validateCreneau(jour, heureDebut, heureFin);

    // 1. Recherche de conflits (QueryBuilder)
    const query = this.emploiRepo
      .createQueryBuilder('e')
      .leftJoinAndSelect('e.salle', 'salle')
      .leftJoinAndSelect('e.enseignant', 'enseignant')
      .where('e.institutId = :institutId', { institutId })
      .andWhere('e.jour = :jour', { jour })
      .andWhere('e.heureDebut < :heureFin', { heureFin })
      .andWhere('e.heureFin > :heureDebut', { heureDebut });

    if (salleId) {
      query.andWhere('(enseignant.id = :enseignantId OR salle.id = :salleId)', {
        enseignantId,
        salleId,
      });
    } else {
      query.andWhere('enseignant.id = :enseignantId', { enseignantId });
    }

    const conflit = await query.getOne();
    if (conflit) {
      const raison =
        conflit.enseignant?.id === Number(enseignantId)
          ? "L'enseignant"
          : 'La salle';
      throw new ConflictException(
        `${raison} est déjà occupé(e) le ${jour} entre ${conflit.heureDebut} et ${conflit.heureFin}.`,
      );
    }

    if (classeId && type?.toLowerCase() !== 'pause') {
      const conflitGroupe = await this.emploiRepo
        .createQueryBuilder('e')
        .where('e.institutId = :institutId', { institutId })
        .andWhere('e.classeId = :classeId', { classeId }) // Vérifie bien que ta colonne s'appelle classeId dans la DB
        .andWhere('e.jour = :jour', { jour })
        .andWhere('e.heureDebut < :heureFin', { heureFin })
        .andWhere('e.heureFin > :heureDebut', { heureDebut })
        .getOne();

      if (conflitGroupe) {
        throw new ConflictException(
          `La classe ${classeId} est déjà occupée entre ${conflitGroupe.heureDebut} et ${conflitGroupe.heureFin}.`,
        );
      }
    }

    // Vérification des doublons modifiée pour éviter les pièges TypeORM
    const queryDoublon = {
      jour,
      heureDebut,
      heureFin,
      matiere,
      institutId,
    } as any;

    if (enseignantId) queryDoublon.enseignant = { id: enseignantId };
    // Utilise la clé relationnelle si classeId plante
    if (classeId) queryDoublon.classe = { id: classeId };

    const doublon = await this.emploiRepo.findOne({ where: queryDoublon });
    if (doublon) {
      throw new ConflictException('Ce créneau existe déjà.');
    }

    // 2. Création
    const nouveauCreneau = this.emploiRepo.create({
      enseignant: { id: enseignantId } as any,
      salle: salleId ? ({ id: salleId } as any) : null,
      classe: classeId ? ({ id: classeId } as any) : null,
      institut: { id: institutId } as any,
      institutId,
      matiere,
      jour,
      heureDebut,
      heureFin,
      type,
    });

    return await this.emploiRepo.save(nouveauCreneau);
  }

  async createBulkCreneaux(items: any[], institutId: number) {
    const results: { success: number; errors: string[]; supprimes: number } = {
      success: 0,
      errors: [],
      supprimes: 0,
    };

    // 1. Résoudre chaque ligne, collecter les enseignants concernés
    const resolved: { item: any; enseignantId?: number; salleId?: number | null; classeId?: number | null; error?: string }[] = [];
    const enseignantsIds = new Set<number>();

    for (const item of items) {
      try {
        const { enseignantId, salleId, classeId } = await this.resolveIds(item, institutId);
        resolved.push({ item, enseignantId, salleId, classeId });
        enseignantsIds.add(enseignantId);
      } catch (e: any) {
        resolved.push({ item, error: e instanceof Error ? e.message : 'Erreur inconnue' });
      }
    }

    // 2. Supprimer uniquement les anciens créneaux de ces enseignants précis
    if (enseignantsIds.size > 0) {
      const creneauxASupprimer = await this.emploiRepo
        .createQueryBuilder('e')
        .leftJoin('e.enseignant', 'enseignant')
        .where('e.institutId = :institutId', { institutId })
        .andWhere('enseignant.id IN (:...ids)', { ids: Array.from(enseignantsIds) })
        .getMany();

      if (creneauxASupprimer.length > 0) {
        await this.emploiRepo.remove(creneauxASupprimer);
        results.supprimes = creneauxASupprimer.length;
      }
    }

    // 3. Recréer
    for (const r of resolved) {
      if (r.error) {
        results.errors.push(`Erreur sur ${r.item.matiere || 'Inconnu'} : ${r.error}`);
        continue;
      }
      try {
        await this.createCreneau(
          r.enseignantId!, r.salleId ?? null, r.item.matiere, r.item.jour,
          r.item.heureDebut, r.item.heureFin, r.item.type, r.classeId ?? null, institutId,
        );
        results.success++;
      } catch (e: any) {
        const msg = e instanceof Error ? e.message : 'Erreur inconnue';
        results.errors.push(`Erreur sur ${r.item.matiere || 'Inconnu'} : ${msg}`);
      }
    }
    return results;
  }

  /**
   * Récupérer tous les créneaux
   */
  async getAllCreneaux() {
    return await this.emploiRepo.find({
      relations: ['enseignant', 'salle'],
      order: { jour: 'ASC', heureDebut: 'ASC' },
    });
  }

  /**
   * Récupérer l'emploi du temps d'un prof
   */
  async getCreneauxByEnseignant(enseignantId: number) {
    return await this.emploiRepo.find({
      where: { enseignant: { id: enseignantId } },
      relations: ['salle'],
      order: { jour: 'ASC', heureDebut: 'ASC' },
    });
  }

  /**
   * Mettre à jour un créneau
   */
  async updateCreneau(
    id: number,
    enseignantId: number,
    salleId: number | null,
    matiere: string,
    jour: string,
    heureDebut: string,
    heureFin: string,
    type: string,
    classeId: number | null,
  ) {
    this.validateRequiredFields(matiere, classeId, type);
    this.validateJour(jour);
    this.validateHoraire(heureDebut, heureFin);
    this.validateCreneau(jour, heureDebut, heureFin);
    await this.validateRelations(enseignantId, salleId, classeId);
    const creneau = await this.emploiRepo.findOne({ where: { id } });

    if (!creneau) throw new NotFoundException('Créneau introuvable');
    const institutId = creneau.institutId;
    // 1. Vérification du conflit pour l'ENSEIGNANT
    const conflitEnseignant = await this.emploiRepo
      .createQueryBuilder('e')
      .leftJoin('e.enseignant', 'enseignant')
      .where('e.id != :id', { id })
      .andWhere('e.institutId = :institutId', {
        institutId,
      })
      .andWhere('e.enseignant.id = :enseignantId', { enseignantId })
      .andWhere('e.jour = :jour', { jour })
      .andWhere('e.heureDebut < :heureFin', { heureFin })
      .andWhere('e.heureFin > :heureDebut', { heureDebut })
      .getOne();

    if (conflitEnseignant) {
      throw new ConflictException(
        "L'enseignant est déjà occupé sur ce créneau horaire.",
      );
    }

    // 2. Vérification du conflit pour la SALLE (uniquement si une salle est fournie)
    if (salleId) {
      const conflitSalle = await this.emploiRepo
        .createQueryBuilder('e')
        .leftJoin('e.salle', 'salle')
        .where('e.id != :id', { id })
        .andWhere('e.institutId = :institutId', {
          institutId,
        })
        .andWhere('e.salle.id = :salleId', { salleId })
        .andWhere('e.jour = :jour', { jour })
        .andWhere('e.heureDebut < :heureFin', { heureFin })
        .andWhere('e.heureFin > :heureDebut', { heureDebut })
        .getOne();

      if (conflitSalle) {
        throw new ConflictException(
          'La salle sélectionnée est déjà réservée pour un autre cours.',
        );
      }
    }
    if (classeId && type?.toLowerCase() !== 'pause') {
      const conflitGroupe = await this.emploiRepo
        .createQueryBuilder('e')
        .where('e.id != :id', { id })
        .andWhere('e.institutId = :institutId', {
          institutId,
        })
        .andWhere('e.classeId = :classeId', { classeId })
        .andWhere('e.jour = :jour', { jour })
        .andWhere('e.heureDebut < :heureFin', { heureFin })
        .andWhere('e.heureFin > :heureDebut', { heureDebut })
        .getOne();

      if (conflitGroupe) {
        throw new ConflictException(
          `La classe ${classeId} est déjà occupée sur ce créneau horaire.`,
        );
      }
    }
    // 3. Mise à jour si aucun conflit n'a été trouvé
    await this.emploiRepo.update(id, {
      enseignant: { id: enseignantId },
      salle: salleId ? ({ id: salleId } as any) : undefined,
      matiere,
      jour,
      heureDebut,
      heureFin,
      type,
      classeId: classeId ?? undefined,
    });

    return { message: 'Mis à jour avec succès' };
  }

  async deleteCreneau(id: number) {
    const result = await this.emploiRepo.delete(id);
    if (result.affected === 0)
      throw new NotFoundException('Créneau introuvable');
    return { message: 'Supprimé' };
  }


  async generateTemplate() {
    // Définition de l'en-tête du fichier
    const data = [
      [
        'EnseignantID',
        'Jour',
        'HeureDebut',
        'HeureFin',
        'Matière',
        'SalleID',
        'Groupe',
        'Type',
      ],
      [1, 'Lundi', '08:30', '10:00', 'Exemple Matière', 1, 'Groupe 1', 'Cours'],
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Modele_Import');

    // Générer le buffer (fichier en mémoire)
    return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  }

  async findByInstitut(institutId: number) {
    return this.emploiRepo.find({
      where: { institut: { id: institutId } },
      relations: ['enseignant', 'salle', 'classe'],
      order: { jour: 'ASC', heureDebut: 'ASC' },
    });
  }
  private validateCreneau(jour: string, heureDebut: string, heureFin: string) {
    if (!this.joursAutorises.includes(jour)) {
      throw new ConflictException(`Jour invalide : ${jour}`);
    }

    const regexHeure = /^([01]\d|2[0-3]):([0-5]\d)$/;

    if (!regexHeure.test(heureDebut) || !regexHeure.test(heureFin)) {
      throw new ConflictException("Format d'heure invalide.");
    }

    if (heureDebut >= heureFin) {
      throw new ConflictException(
        "L'heure de fin doit être supérieure à l'heure de début.",
      );
    }
  }
  private async validateRelations(
    enseignantId: number,
    salleId: number | null,
    classeId: number | null,
  ) {
    const enseignant = await this.userRepo.findOne({
      where: {
        id: enseignantId,
        role: 'enseignant',
        isBlocked: false,
      },
    });

    if (!enseignant) {
      console.log('validateRelations — enseignantId reçu:', enseignantId);
      const brut = await this.userRepo.findOne({ where: { id: enseignantId } });
      console.log('validateRelations — user brut trouvé (sans filtre):', brut);
      throw new NotFoundException('Enseignant introuvable');
    }

    if (salleId) {
      const salle = await this.salleRepo.findOne({
        where: { id: salleId },
      });

      if (!salle) {
        throw new NotFoundException('Salle introuvable');
      }
    }
    if (classeId) {
      const classe = await this.classeRepo.findOne({
        where: { id: classeId },
      });

      if (!classe) {
        throw new NotFoundException('Classe introuvable');
      }
    }
  }
  private validateHoraire(heureDebut: string, heureFin: string) {
    if (heureDebut >= heureFin) {
      throw new ConflictException(
        "L'heure de fin doit être après l'heure de début.",
      );
    }
  }
  private validateJour(jour: string) {
    console.log('====================');
    console.log('JOUR RECU:', jour);
    console.log('TYPE:', typeof jour);
    console.log('JSON:', JSON.stringify(jour));

    const joursAutorises = [
      'Lundi',
      'Mardi',
      'Mercredi',
      'Jeudi',
      'Vendredi',
      'Samedi',
    ];

    console.log('EST VALIDE ?', joursAutorises.includes(jour));

    if (!joursAutorises.includes(jour)) {
      throw new ConflictException(`Jour invalide : ${jour}`);
    }
  }
  private validateRequiredFields(
    matiere: string,
    classeId: any, // Changé en 'any' pour intercepter les faux types
    type: string,
  ) {
    const isPause = type?.toLowerCase() === 'pause';

    if (!isPause) {
      if (!matiere || !matiere.trim()) {
        throw new ConflictException('La matière est obligatoire.');
      }

      // Vérification ultra-sécurisée : valide si null, undefined, chaîne vide ou texte "null"/"undefined"
      if (
        classeId === null ||
        classeId === undefined ||
        classeId === '' ||
        classeId === 'null' ||
        classeId === 'undefined'
      ) {
        throw new ConflictException('La classe est obligatoire.');
      }
    }
  }
}
