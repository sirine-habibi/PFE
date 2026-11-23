import { Injectable, NotFoundException, ForbiddenException, } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Classe } from './classe.entity';
import { Etudiant } from '../etudiants/etudiant.entity';
import { Emploi } from '../emploi/emploi.entity';

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const TYPES = ['cours', 'td', 'tp'];

// "Mardi", "mardi " ou avec accents -> index 0..5 (-1 si inconnu)
const indexJour = (jour: string): number =>
  JOURS.indexOf(
    (jour ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase(),
  );

const hhmm = (t: string): string => (t ?? '').slice(0, 5);

const nomComplet = (p: any): string =>
  `${p?.prenom ?? ''} ${p?.nom ?? ''}`.trim() || '—';

@Injectable()
export class ClasseService {
  constructor(
    @InjectRepository(Classe)
    private classeRepo: Repository<Classe>,
    @InjectRepository(Etudiant)
    private etudiantRepo: Repository<Etudiant>,
    @InjectRepository(Emploi)
    private emploiRepo: Repository<Emploi>,
  ) { }

  async create(body: any): Promise<Classe> {
    const classe = this.classeRepo.create({
      nom: body.nom,
      niveau: body.niveau,
      departementId: body.departementId,
      institutId: body.institutId,
    });
    return this.classeRepo.save(classe);
  }

  // Liste des classes de l'institut, avec le nombre d'étudiants de chacune
  async findByInstitut(institutId: number): Promise<any[]> {
    const classes = await this.classeRepo.find({
      where: { institutId },
      relations: ['departement'],
      order: { nom: 'ASC' },
    });
    if (!classes.length) return [];

    const lignes = await this.etudiantRepo
      .createQueryBuilder('e')
      .select('e.classeId', 'classeId')
      .addSelect('COUNT(e.id)', 'nb')
      .where('e.classeId IN (:...ids)', { ids: classes.map((c) => c.id) })
      .groupBy('e.classeId')
      .getRawMany();

    const nb = new Map<number, number>(
      lignes.map((l) => [Number(l.classeId), Number(l.nb)]),
    );

    return classes.map((c) => ({ ...c, nbEtudiants: nb.get(c.id) ?? 0 }));
  }
  async findClassesPourUtilisateur(
    userId: number,
    institutId: number,
    departementId: number,
    role: string,
  ): Promise<any[]> {

    let classes: Classe[] = [];

    // ADMIN : toutes les classes de son institut
    if (role === 'admin') {
      classes = await this.classeRepo.find({
        where: { institutId },
        relations: ['departement'],
        order: { nom: 'ASC' },
      });
    }

    // RESPONSABLE : classes de son département
    else if (role === 'responsable') {
      if (!departementId) {
        throw new ForbiddenException('Département non autorisé.');
      }

      classes = await this.classeRepo.find({
        where: { institutId, departementId },
        relations: ['departement'],
        order: { nom: 'ASC' },
      });
    }

    // ENSEIGNANT : classes de son emploi du temps
    else if (role === 'enseignant') {
      const emplois = await this.emploiRepo
        .createQueryBuilder('emploi')
        .innerJoin('emploi.classe', 'classe')
        .innerJoin('emploi.enseignant', 'enseignant')
        .select('classe.id', 'classeId')
        .where('enseignant.id = :userId', { userId })
        .andWhere('classe.institutId = :institutId', { institutId })
        .distinct(true)
        .getRawMany();

      const ids = emplois.map((e) => Number(e.classeId));

      if (ids.length > 0) {
        classes = await this.classeRepo.find({
          where: ids.map((id) => ({ id, institutId })),
          relations: ['departement'],
          order: { nom: 'ASC' },
        });
      }
    }

    else {
      throw new ForbiddenException('Accès refusé.');
    }

    // Nombre d'étudiants dans chaque classe
    if (classes.length === 0) return [];

    const lignes = await this.etudiantRepo
      .createQueryBuilder('e')
      .select('e.classeId', 'classeId')
      .addSelect('COUNT(e.id)', 'nb')
      .where('e.classeId IN (:...ids)', {
        ids: classes.map((c) => c.id),
      })
      .groupBy('e.classeId')
      .getRawMany();

    const nb = new Map<number, number>(
      lignes.map((l) => [Number(l.classeId), Number(l.nb)]),
    );

    return classes.map((c) => ({
      ...c,
      nbEtudiants: nb.get(c.id) ?? 0,
    }));
  }
  // Détail d'une classe : étudiants, enseignants et emploi du temps
  async findDetails(id: number) {
    const classe = await this.classeRepo.findOne({ where: { id } });
    if (!classe) throw new NotFoundException('Classe introuvable');

    // champs choisis explicitement : on ne renvoie jamais le token d'invitation
    const etudiants = await this.etudiantRepo.find({
      where: { classeId: id },
      select: { id: true, nom: true, prenom: true, email: true, cin: true, statut: true },
      order: { nom: 'ASC' },
    });

    const emplois = (
      await this.emploiRepo.find({
        where: { classeId: id },
        relations: ['enseignant', 'salle'],
      })
    ).filter((e) => !!e.matiere && (e.type ?? '').toLowerCase() !== 'pause');

    // Enseignants distincts avec leurs matières
    const parEnseignant = new Map<
      number,
      { id: number; nom: string; prenom: string; matieres: Set<string>; nbSeances: number }
    >();
    for (const e of emplois) {
      const ens: any = e.enseignant;
      if (!ens) continue;
      const existant = parEnseignant.get(ens.id) ?? {
        id: ens.id,
        nom: ens.nom ?? '',
        prenom: ens.prenom ?? '',
        matieres: new Set<string>(),
        nbSeances: 0,
      };
      existant.matieres.add(e.matiere as string);
      existant.nbSeances += 1;
      parEnseignant.set(ens.id, existant);
    }

    const enseignants = [...parEnseignant.values()].map((e) => ({
      ...e,
      matieres: [...e.matieres],
    }));

    // Séances triées par jour puis par heure
    const seances = emplois
      .map((e) => {
        const type = (e.type ?? 'cours').toLowerCase();
        return {
          id: e.id,
          jourIndex: indexJour(e.jour),
          jour: e.jour,
          debut: hhmm(e.heureDebut as string),
          fin: hhmm(e.heureFin as string),
          matiere: e.matiere,
          enseignant: nomComplet(e.enseignant),
          salle: e.salle?.nom ?? '—',
          type: TYPES.includes(type) ? type : 'cours',
        };
      })
      .filter((s) => s.jourIndex >= 0)
      .sort((a, b) => a.jourIndex - b.jourIndex || a.debut.localeCompare(b.debut))
      .map(({ jourIndex, ...s }) => s);

    return { etudiants, enseignants, seances };
  }
  async findDetailsPourUtilisateur(
    classeId: number,
    userId: number,
    institutId: number,
    departementId: number,
    role: string,
  ) {
    // Vérifier que la classe existe dans le bon institut
    const classe = await this.classeRepo.findOne({
      where: { id: classeId, institutId },
    });

    if (!classe) {
      throw new NotFoundException('Classe introuvable.');
    }

    // Vérifier les droits selon le rôle
    if (role === 'responsable' && classe.departementId !== departementId) {
      throw new ForbiddenException('Cette classe ne dépend pas de votre département.');
    }

    if (!['admin', 'responsable', 'enseignant'].includes(role)) {
      throw new ForbiddenException('Accès refusé.');
    }

    // Pour l'enseignant : récupérer uniquement ses séances
    if (role === 'enseignant') {
      const emplois = await this.emploiRepo
        .createQueryBuilder('emploi')
        .where('emploi.classeId = :classeId', { classeId })
        .andWhere('emploi.enseignantId = :userId', { userId })
        .getMany();

      if (emplois.length === 0) {
        throw new ForbiddenException('Vous ne possédez aucune séance dans cette classe.');
      }

      const details = await this.findDetails(classeId);

      const idsEmplois = new Set(emplois.map((e) => e.id));

      return {
        ...details,
        enseignants: details.enseignants.filter((e) => e.id === userId),
        seances: details.seances.filter((s) => idsEmplois.has(s.id)),
      };
    }

    // Admin et responsable : toutes les séances de la classe
    return this.findDetails(classeId);
  }
  async update(id: number, body: any): Promise<Classe> {
    const classe = await this.classeRepo.findOne({ where: { id } });
    if (!classe) throw new NotFoundException('Classe introuvable');
    Object.assign(classe, {
      nom: body.nom,
      niveau: body.niveau,
      departementId: body.departementId,
    });
    return this.classeRepo.save(classe);
  }

  async delete(id: number) {
    const result = await this.classeRepo.delete(id);
    if (result.affected === 0) throw new NotFoundException('Classe introuvable');
    return { message: 'Classe supprimée avec succès' };
  }
}