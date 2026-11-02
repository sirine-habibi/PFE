import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Departement } from './departement.entity';
import { CreateDepartementDto } from './dto/create-departement.dto';
import { UpdateDepartementDto } from './dto/update-departement.dto';
import { Institut } from '../instituts/institut.entity';

@Injectable()
export class DepartementService {
  constructor(
    @InjectRepository(Departement)
    private readonly departementRepository: Repository<Departement>,
    @InjectRepository(Institut)
    private readonly institutRepository: Repository<Institut>,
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
  async create(createDepartementDto: CreateDepartementDto): Promise<Departement> {
    const { nom, description, institutId } = createDepartementDto;

    const institut = await this.institutRepository.findOne({ where: { id: institutId } });
    if (!institut) {
      throw new NotFoundException(`L'institut avec l'ID ${institutId} n'existe pas.`);
    }

    const newDept = this.departementRepository.create({
      nom,
      description: description || '',
      institut,
      institutId,
    });

    return this.departementRepository.save(newDept);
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
      relations: ['institut', 'responsables'], // ✅ AJOUT — charge le responsable lié
      order: { nom: 'ASC' },
    });
    return depts.map((d) => this.formatDept(d));
  }

  // ✅ AJOUT — nécessaire pour le bouton "Modifier" du frontend
  async update(id: number, dto: UpdateDepartementDto) {
    const dept = await this.departementRepository.findOne({ where: { id } });
    if (!dept) throw new NotFoundException('Département non trouvé.');

    if (dto.nom) dept.nom = dto.nom;
    if (dto.description !== undefined) dept.description = dto.description;

    await this.departementRepository.save(dept);
    return { message: 'Département mis à jour avec succès.' };
  }

  async remove(id: number) {
    const dept = await this.departementRepository.findOne({
      where: { id },
      relations: ['responsables'],
    });
    if (!dept) throw new NotFoundException('Département non trouvé.');

    const usersLies = dept.responsables?.length || 0;
    if (usersLies > 0) {
      throw new ConflictException(
        `Impossible de supprimer ce département : ${usersLies} utilisateur(s) y sont encore rattaché(s).`,
      );
    }

    await this.departementRepository.delete(id);
    return { message: 'Département supprimé avec succès.' };
  }
}