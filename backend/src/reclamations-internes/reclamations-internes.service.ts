import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ReclamationInterne } from './reclamation-interne.entity';
import { CreateReclamationInterneDto } from './dto/create-reclamation-interne.dto';
import { UpdateReclamationInterneDto } from './dto/update-reclamation-interne.dto';
import { ReclamationsInternesGateway } from './reclamations-internes.gateway';
import { ReclamationsService } from '../reclamations/reclamations.service';
import { User } from '../users/users.entity';


@Injectable()
export class ReclamationsInternesService {
    constructor(
        @InjectRepository(ReclamationInterne)
        private repo: Repository<ReclamationInterne>,
        @InjectRepository(User)
        private userRepo: Repository<User>,
        private gateway: ReclamationsInternesGateway,
        private reclamationsService: ReclamationsService,
    ) { }
    private async findAdminByInstitut(institutId: number) {
        const admin = await this.userRepo.findOne({
            where: { institut: { id: institutId }, role: 'admin' },
            relations: ['institut'],
        });
        if (!admin) throw new NotFoundException("Aucun administrateur trouvé pour cet institut");
        return admin;
    }
    async create(dto: CreateReclamationInterneDto, responsableId: number, institutId: number) {
        const admin = await this.findAdminByInstitut(institutId);

        const reclamation = new ReclamationInterne();
        reclamation.titre = dto.titre;
        reclamation.description = dto.description;
        reclamation.categorie = dto.categorie;
        reclamation.priorite = dto.priorite;
        reclamation.statut = 'ouverte';
        reclamation.responsableId = responsableId;
        reclamation.adminId = admin.id;
        reclamation.institutId = institutId;

        const saved = await this.repo.save(reclamation);
        this.gateway.notifyAdmin(saved);
        return saved;
    }

    async findMine(responsableId: number) {
        return this.repo.find({
            where: { responsableId },
            order: { createdAt: 'DESC' },
        });
    }

    async findForAdmin(institutId: number) {
        return this.repo.find({
            where: { institutId },
            order: { createdAt: 'DESC' },
        });
    }

    async findOne(id: number) {
        const rec = await this.repo.findOne({ where: { id } });
        if (!rec) throw new NotFoundException('Réclamation interne introuvable');
        return rec;
    }

    async updateByAdmin(id: number, adminId: number, dto: UpdateReclamationInterneDto) {
        const rec = await this.findOne(id);
        if (rec.adminId !== adminId) {
            throw new ForbiddenException("Cette réclamation ne vous concerne pas");
        }

        if (dto.statut) rec.statut = dto.statut;
        if (dto.reponseAdmin !== undefined) rec.reponseAdmin = dto.reponseAdmin;

        const updated = await this.repo.save(rec);
        this.gateway.notifyResponsable(updated);
        return updated;
    }

    async transfererVersSuperAdmin(id: number, adminId: number, institutId: number, institutNom: string) {
        const rec = await this.findOne(id);
        if (rec.adminId !== adminId) {
            throw new ForbiddenException("Cette réclamation ne vous concerne pas");
        }
        if (rec.statut === 'transferee') {
            throw new ForbiddenException("Cette réclamation a déjà été transférée");
        }

        const reclamationCreee = await this.reclamationsService.create(
            {
                titre: `[Transféré] ${rec.titre}`,
                description: rec.description,
                categorie: rec.categorie,
                priorite: rec.priorite,
            },
            adminId,
            institutId,
            institutNom,
        );

        rec.statut = 'transferee';
        rec.reclamationTransfereeId = reclamationCreee.id;
        const updated = await this.repo.save(rec);
        this.gateway.notifyResponsable(updated);

        return updated;
    }
}