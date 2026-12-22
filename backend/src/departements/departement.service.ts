import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Departement } from './departement.entity';
import { CreateDepartementDto } from './dto/create-departement.dto';
import { UpdateDepartementDto } from './dto/update-departement.dto';
import { Institut } from '../instituts/institut.entity';
import { User } from '../users/users.entity';

@Injectable()
export class DepartementService {
  constructor(
    @InjectRepository(Departement)
    private readonly departementRepository: Repository<Departement>,
    @InjectRepository(Institut)
    private readonly institutRepository: Repository<Institut>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) { }

  // ✅ Transforme la relation "responsables" (tableau) en un seul objet "responsable"
  // pour correspondre à ce qu'attend le frontend (dept.responsable.nom)
  private formatDept(dept: Departement) {
    const { responsables, ...rest } = dept;
    const users = responsables || [];
    return {
      ...rest,
      responsable: users.find((u) => u.role === 'responsable') || null,
      enseignantsCount: users.filter((u) => u.role === 'enseignant').length,
    };
  }

  // ✅ Vérifie qu'un utilisateur peut devenir responsable de ce département
  // (rôle responsable, même institut, pas déjà affecté ailleurs)
  private async findAssignableResponsable(
    responsableId: number,
    institutId: number,
    deptId?: number,
  ): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { id: responsableId },
      relations: ['institut', 'departement'],
    });

    if (!user || user.role !== 'responsable' || user.institut?.id !== institutId) {
      throw new NotFoundException('Responsable introuvable dans cet institut.');
    }

    if (user.departement && user.departement.id !== deptId) {
      throw new ConflictException(
        `${user.nom} ${user.prenom} est déjà responsable d'un autre département.`,
      );
    }

    return user;
  }

  // ✅ Retire l'affectation des responsables actuels d'un département
  private async detachResponsables(deptId: number) {
    const users = await this.userRepository.find({
      where: { role: 'responsable', departement: { id: deptId } } as any,
    });
    if (users.length === 0) return;

    for (const u of users) {
      u.departement = null as any;
    }
    await this.userRepository.save(users);
  }

  async create(createDepartementDto: CreateDepartementDto): Promise<Departement> {
    const { nom, description, institutId, responsableId } = createDepartementDto;

    const institut = await this.institutRepository.findOne({ where: { id: institutId } });
    if (!institut) {
      throw new NotFoundException(`L'institut avec l'ID ${institutId} n'existe pas.`);
    }

    // Validation AVANT de créer le département (évite un département orphelin)
    let responsable: User | null = null;
    if (responsableId) {
      responsable = await this.findAssignableResponsable(responsableId, institutId);
    }

    const newDept = this.departementRepository.create({
      nom,
      description: description || '',
      institut,
      institutId,
    });
    const saved = await this.departementRepository.save(newDept);

    if (responsable) {
      responsable.departement = saved as any;
      await this.userRepository.save(responsable);
    }

    return saved;
  }

  async findAll() {
    const depts = await this.departementRepository.find({
      relations: ['institut', 'responsables'],
    });
    return depts.map((d) => this.formatDept(d));
  }

  async findByInstitut(institutId: number) {
    const depts = await this.departementRepository.find({
      where: { institut: { id: institutId } },
      relations: ['institut', 'responsables'], // ✅ charge le responsable lié
      order: { nom: 'ASC' },
    });
    return depts.map((d) => this.formatDept(d));
  }

  // ✅ Liste des responsables d'un institut (pour le select du formulaire)
  async findResponsablesByInstitut(institutId: number) {
    const users = await this.userRepository.find({
      where: { role: 'responsable', institut: { id: institutId } } as any,
      relations: ['departement'],
      order: { nom: 'ASC' } as any,
    });
    return users.map((u) => ({
      id: u.id,
      nom: u.nom,
      prenom: u.prenom,
      departementId: u.departement?.id ?? null,
    }));
  }

  // ✅ Nécessaire pour le bouton "Modifier" du frontend
  async update(id: number, dto: UpdateDepartementDto) {
    const dept = await this.departementRepository.findOne({ where: { id } });
    if (!dept) throw new NotFoundException('Département non trouvé.');

    if (dto.nom) dept.nom = dto.nom;
    if (dto.description !== undefined) dept.description = dto.description;

    // ✅ Changement de responsable (undefined = on ne touche pas)
    if (dto.responsableId !== undefined) {
      if (dto.responsableId === null) {
        await this.detachResponsables(id);
      } else {
        const current = await this.userRepository.find({
          where: { role: 'responsable', departement: { id } } as any,
        });
        const alreadyAssigned = current.some((u) => u.id === dto.responsableId);

        if (!alreadyAssigned) {
          // On valide le nouveau AVANT de retirer l'ancien
          const nouveau = await this.findAssignableResponsable(
            dto.responsableId,
            dept.institutId,
            id,
          );
          await this.detachResponsables(id);
          nouveau.departement = dept;
          await this.userRepository.save(nouveau);
        }
      }
    }

    await this.departementRepository.save(dept);
    return { message: 'Département mis à jour avec succès.' };
  }

  async remove(id: number) {
    const dept = await this.departementRepository.findOne({
      where: { id },
      relations: ['responsables'],
    });
    if (!dept) throw new NotFoundException('Département non trouvé.');

    // Seuls les non-responsables bloquent la suppression ;
    // le responsable est simplement détaché (comme annoncé dans l'alerte du frontend)
    const usersLies = (dept.responsables || []).filter(
      (u) => u.role !== 'responsable',
    ).length;

    if (usersLies > 0) {
      throw new ConflictException(
        `Impossible de supprimer ce département : ${usersLies} utilisateur(s) y sont encore rattaché(s).`,
      );
    }

    await this.detachResponsables(id);
    await this.departementRepository.delete(id);
    return { message: 'Département supprimé avec succès.' };
  }
}