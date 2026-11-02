import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Institut } from './institut.entity';
import { IsNull, Not } from 'typeorm';
import { User } from '../users/users.entity';
import { Salle } from '../salles/salle.entity';
import { Departement } from '../departements/departement.entity';
import { Etudiant } from '../etudiants/etudiant.entity';
@Injectable()
export class InstitutService {
  constructor(
    @InjectRepository(Institut)
    private repo: Repository<Institut>,
    @InjectRepository(User) private userRepo: Repository<User>,
    @InjectRepository(Salle) private salleRepo: Repository<Salle>,
    @InjectRepository(Departement) private deptRepo: Repository<Departement>,
    @InjectRepository(Etudiant) private etudiantRepo: Repository<Etudiant>,
  ) { }

  create(data: Partial<Institut>) {
    const newInst = this.repo.create(data);
    return this.repo.save(newInst);
  }

  // Modifier findAll() pour ne montrer que les instituts actifs par défaut
  findAll(includeArchived: boolean = false) {
    if (includeArchived) {
      return this.repo.find({ order: { id: 'DESC' } });
    }
    return this.repo.find({
      where: { status: Not('Archivé') },
      order: { id: 'DESC' },
    });
  }

  // Nouvelle méthode pour lister uniquement les archivés
  findArchived() {
    return this.repo.find({
      where: { status: 'Archivé' },
      order: { id: 'DESC' },
    });
  }

  // Archiver un institut (au lieu de le supprimer)
  async archive(id: number) {
    const inst = await this.repo.findOneBy({ id });
    if (!inst) throw new NotFoundException(`Institut #${id} introuvable`);

    inst.status = 'Archivé';
    await this.repo.save(inst);

    // Bloquer tous les comptes liés à cet institut
    await this.userRepo
      .createQueryBuilder()
      .update()
      .set({ isBlocked: true })
      .where('institutId = :id', { id })
      .execute();

    return { success: true, message: `Institut "${inst.nom}" archivé avec succès` };
  }

  // Désarchiver (réactiver)
  async unarchive(id: number) {
    const inst = await this.repo.findOneBy({ id });
    if (!inst) throw new NotFoundException(`Institut #${id} introuvable`);

    inst.status = 'Actif';
    await this.repo.save(inst);

    // Réactiver les comptes liés
    await this.userRepo
      .createQueryBuilder()
      .update()
      .set({ isBlocked: false })
      .where('institutId = :id', { id })
      .execute();

    return { success: true, message: `Institut "${inst.nom}" réactivé avec succès` };
  }

  // Dans instituts.service.ts
  async findAvailable() {
    return await this.repo
      .createQueryBuilder('institut')
      .leftJoin('institut.users', 'user', 'user.role = :role', {
        role: 'admin',
      })
      .where('user.id IS NULL') // On ne prend que ceux qui n'ont pas d'admin
      .getMany();
  }
  async update(id: number, data: any, logo?: string) {
    const inst = await this.repo.findOneBy({ id });

    if (!inst) {
      throw new NotFoundException();
    }

    if (data.effectif) {
      data.effectif = Number(data.effectif);
    }

    if (data.nbDepartements) {
      data.nbDepartements = Number(data.nbDepartements);
    }

    if (data.nbSalles) {
      data.nbSalles = Number(data.nbSalles);
    }

    if (data.latitude === 'null' || data.latitude === '') {
      data.latitude = null;
    }

    if (data.longitude === 'null' || data.longitude === '') {
      data.longitude = null;
    }

    if (logo) {
      data.logo = logo;
    }

    Object.assign(inst, data);

    return this.repo.save(inst);
  }

  async delete(id: number, force: boolean = false) {
    const institut = await this.repo.findOneBy({ id });
    if (!institut) {
      throw new NotFoundException(`Institut #${id} introuvable`);
    }

    const [departementsCount, sallesCount, etudiantsCount, enseignantsCount] =
      await Promise.all([
        this.deptRepo.count({ where: { institut: { id } } }),
        this.salleRepo.count({ where: { institutId: id } }),
        this.etudiantRepo.count({ where: { institutId: id } }),
        this.userRepo.count({ where: { institut: { id }, role: 'enseignant' } }),
      ]);

    const hasData = departementsCount > 0 || sallesCount > 0 ||
      etudiantsCount > 0 || enseignantsCount > 0;

    // Si l'institut contient des données et que la suppression n'est pas forcée,
    // on propose l'archivage plutôt que de supprimer directement
    if (hasData && !force) {
      return {
        requiresArchive: true,
        message: 'Cet institut contient des données, il sera archivé plutôt que supprimé',
        data: {
          departements: departementsCount,
          salles: sallesCount,
          etudiants: etudiantsCount,
          enseignants: enseignantsCount,
        },
      };
    }

    // Suppression complète (institut vide OU force=true)
    try {
      await this.userRepo.update(
        { institut: { id }, role: 'admin' },
        { institut: null } as any,
      );

      await this.etudiantRepo.delete({ institutId: id });
      await this.userRepo.delete({ institut: { id }, role: 'enseignant' });
      await this.userRepo.delete({ institut: { id }, role: 'responsable' });
      await this.salleRepo.delete({ institutId: id });
      await this.deptRepo.delete({ institut: { id } });
      await this.repo.delete(id);

      return { success: true, message: 'Institut et toutes ses données supprimés avec succès' };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erreur inconnue';
      console.error('❌ Erreur lors de la suppression:', error);
      throw new BadRequestException(`Impossible de supprimer l'institut : ${message}`);
    }
  }
  async getStats() {
    const total = await this.repo.count();
    const locations = await this.repo.find({
      select: ['nom', 'latitude', 'longitude', 'ville'], // ✅ ajouter ville
    });
    console.log('Locations:', locations);
    return { total, locations };
  }
  async geocodeExisting() {
    const instituts = await this.repo.find({
      where: [{ latitude: IsNull() }, { longitude: IsNull() }],
    });

    for (const inst of instituts) {
      try {
        // Stratégie : Utiliser le NOM de l'institut + VILLE.
        // C'est plus précis pour Nominatim en Tunisie.
        const query = `${inst.nom}, ${inst.ville || ''}, Tunisie`;

        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`,
          { headers: { 'User-Agent': 'SmartClass-Admin-App' } },
        );

        const data = await res.json();

        if (data && data.length > 0) {
          inst.latitude = parseFloat(data[0].lat);
          inst.longitude = parseFloat(data[0].lon);

          await this.repo.save(inst);
          console.log(`✅ ${inst.nom} localisé !`);
        } else {
          console.log(`⚠️ Impossible de trouver : ${inst.nom}`);
        }

        // Pause obligatoire pour l'API gratuite
        await new Promise((r) => setTimeout(r, 1200));
      } catch (err) {
        console.error(`❌ Erreur pour ${inst.nom}`, err);
      }
    }
    return { message: 'Géocodage automatique terminé' };
  }

  async updateConfigHoraires(id: number, config: any) {
    const inst = await this.repo.findOneBy({ id });
    if (!inst) throw new NotFoundException('Institut introuvable');

    Object.assign(inst, {
      heureDebutJournee: config.heureDebutJournee,
      heureFinJournee: config.heureFinJournee,
      heureDebutPause: config.heureDebutPause,
      heureFinPause: config.heureFinPause,
      dureeCreneauMinutes: Number(config.dureeCreneauMinutes),
    });

    return this.repo.save(inst);
  }

  async getConfigHoraires(id: number) {
    const inst = await this.repo.findOneBy({ id });
    if (!inst) throw new NotFoundException('Institut introuvable');

    return {
      heureDebutJournee: inst.heureDebutJournee || '08:00',
      heureFinJournee: inst.heureFinJournee || '18:00',
      heureDebutPause: inst.heureDebutPause || '12:00',
      heureFinPause: inst.heureFinPause || '14:00',
      dureeCreneauMinutes: inst.dureeCreneauMinutes || 90,
    };
  }
  async getStatsDynamiques(institutId: number) {
    const [etudiants, salles, departements, enseignants, adminActif] =
      await Promise.all([
        this.etudiantRepo.count({ where: { institutId } }),
        this.salleRepo.count({ where: { institutId } }),
        this.deptRepo.count({ where: { institut: { id: institutId } } }),
        this.userRepo.count({
          where: { role: 'enseignant', institut: { id: institutId } },
        }),
        this.userRepo.findOne({
          where: {
            role: 'admin',
            institut: { id: institutId },
            isBlocked: false,
          },
          select: ['id', 'lastLogin'],
        }),
      ]);

    // Admin actif = a déjà connecté (lastLogin non null) et non bloqué
    const isActive = adminActif !== null && adminActif.lastLogin !== null;

    return { etudiants, salles, departements, enseignants, isActive };
  }
  async findOne(id: number) {
    const institut = await this.repo.findOne({
      where: { id },
    });

    if (!institut) {
      throw new NotFoundException(`Institut #${id} introuvable`);
    }

    return institut;
  }
}
