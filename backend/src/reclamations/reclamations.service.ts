import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Reclamation } from './reclamation.entity';
import { CreateReclamationDto } from './dto/create-reclamation.dto';
import { UpdateReclamationDto } from './dto/update-reclamation.dto';
import { ReclamationsGateway } from './reclamations.gateway';

@Injectable()
export class ReclamationsService {
  constructor(
    @InjectRepository(Reclamation)
    private reclamationRepo: Repository<Reclamation>,
    private gateway: ReclamationsGateway,
  ) { }

  async create(dto: CreateReclamationDto, adminId: number, institutId: number, institutNom: string) {
    const reclamation = new Reclamation();
    reclamation.titre = dto.titre;
    reclamation.description = dto.description;
    reclamation.categorie = dto.categorie;
    reclamation.priorite = dto.priorite;
    reclamation.statut = 'ouverte';
    reclamation.adminId = adminId;
    reclamation.institutId = institutId;
    reclamation.institutNom = institutNom;

    const saved = await this.reclamationRepo.save(reclamation);
    this.gateway.notifySuperAdmin(saved);
    return saved;
  }

  async findAll(statut?: string, priorite?: string) {
    const where: any = {};
    if (statut) where.statut = statut;
    if (priorite) where.priorite = priorite;

    return this.reclamationRepo.find({
      where,
      order: { createdAt: 'DESC' },
    });
  }

  async findMine(institutId: number) {
    return this.reclamationRepo.find({
      where: { institutId, masqueeParAdmin: false },
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: number) {
    const rec = await this.reclamationRepo.findOne({ where: { id } });
    if (!rec) throw new NotFoundException('Réclamation introuvable');
    return rec;
  }

  async updateBySuperAdmin(id: number, dto: UpdateReclamationDto) {
    const rec = await this.findOne(id);

    if (dto.statut) rec.statut = dto.statut;
    if (dto.reponseSuperAdmin !== undefined) rec.reponseSuperAdmin = dto.reponseSuperAdmin;

    const updated = await this.reclamationRepo.save(rec);
    this.gateway.notifyAdmin(updated);

    return updated;
  }

  async remove(id: number, institutId: number) {
    const rec = await this.findOne(id);
    if (rec.institutId !== institutId) {
      throw new ForbiddenException("Vous ne pouvez pas supprimer cette réclamation");
    }
    rec.masqueeParAdmin = true;
    return this.reclamationRepo.save(rec);
  }

  async getStats() {
    const total = await this.reclamationRepo.count();
    const ouvertes = await this.reclamationRepo.count({ where: { statut: 'ouverte' } });
    const enCours = await this.reclamationRepo.count({ where: { statut: 'en_cours' } });
    const resolues = await this.reclamationRepo.count({ where: { statut: 'resolue' } });
    const urgentes = await this.reclamationRepo.count({ where: { priorite: 'urgente', statut: 'ouverte' } });

    return { total, ouvertes, enCours, resolues, urgentes };
  }
}