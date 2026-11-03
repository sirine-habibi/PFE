import { Injectable, ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { Salle } from '../salles/salle.entity';
import { Classe } from '../classes/classe.entity';
import { User } from '../users/users.entity';
import { Etudiant } from '../etudiants/etudiant.entity';
import { Emploi } from '../emploi/emploi.entity';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { EtudiantService } from '../etudiants/etudiant.service';
import { EmploiService } from '../emploi/emploi.service';
import { Departement } from '../departements/departement.entity';

@Injectable()
export class ResponsableService {
    constructor(
        @InjectRepository(Salle) private salleRepo: Repository<Salle>,
        @InjectRepository(Classe) private classeRepo: Repository<Classe>,
        @InjectRepository(User) private userRepo: Repository<User>,
        @InjectRepository(Etudiant) private etudiantRepo: Repository<Etudiant>,
        @InjectRepository(Emploi) private emploiRepo: Repository<Emploi>,
        private usersService: UsersService,
        private etudiantService: EtudiantService,
        private emploiService: EmploiService,
    ) { }

    async getSalles(departementId: number) {
        return this.salleRepo.find({ where: { departements: { id: departementId } } });
    }

    async getClasses(departementId: number) {
        return this.classeRepo.find({ where: { departementId } });
    }

    async getEnseignants(departementId: number) {
        return this.userRepo.find({ where: { departementId, role: 'enseignant' } });
    }

    async getEtudiants(departementId: number) {
        return this.etudiantRepo.find({ where: { departementId } });
    }

    async getEmploi(departementId: number) {
        // Emploi n'a pas de departementId direct : on filtre via la classe liée
        return this.emploiRepo
            .createQueryBuilder('emploi')
            .leftJoinAndSelect('emploi.enseignant', 'enseignant')
            .leftJoinAndSelect('emploi.salle', 'salle')
            .leftJoinAndSelect('emploi.classe', 'classe')
            .where('classe.departementId = :departementId', { departementId })
            .getMany();
    }

    async getStats(departementId: number) {
        const salles = await this.salleRepo.count({ where: { departements: { id: departementId } } });
        const classes = await this.classeRepo.count({ where: { departementId } });
        const enseignants = await this.userRepo.count({ where: { departementId, role: 'enseignant' } });
        const etudiants = await this.etudiantRepo.count({ where: { departementId } });

        return { salles, classes, enseignants, etudiants };
    }

    async createSalle(dto: any, departementId: number, institutId: number) {
        const salle = this.salleRepo.create({
            ...dto,
            institutId,
            departements: [{ id: departementId }],
        });
        return this.salleRepo.save(salle);
    }

    async updateSalle(id: number, dto: any, departementId: number) {
        const salle = await this.salleRepo.findOne({
            where: { id, departements: { id: departementId } },
        });
        if (!salle) {
            throw new ForbiddenException("Cette salle n'appartient pas à votre département");
        }
        Object.assign(salle, dto);
        return this.salleRepo.save(salle);
    }

    async deleteSalle(id: number, departementId: number) {
        const salle = await this.salleRepo.findOne({ where: { id }, relations: ['departements'] });
        if (!salle || !salle.departements.some((d) => d.id === departementId)) {
            throw new ForbiddenException("Cette salle n'appartient pas à votre département");
        }
        // on retire uniquement MON département, les autres gardent la salle
        salle.departements = salle.departements.filter((d) => d.id !== departementId);
        return this.salleRepo.save(salle);
    }

    async getSallesDisponibles(institutId: number, departementIdActuel: number) {
        const salles = await this.salleRepo.find({
            where: { institutId },
            relations: ['departements'],
        });
        return salles.filter((s) => !s.departements.some((d) => d.id === departementIdActuel));
    }

    async assignerSalle(id: number, departementId: number, institutId: number) {
        const salle = await this.salleRepo.findOne({
            where: { id, institutId },
            relations: ['departements'],
        });
        if (!salle) {
            throw new ForbiddenException("Cette salle n'existe pas dans votre institut");
        }
        if (salle.departements.some((d) => d.id === departementId)) {
            throw new BadRequestException('Cette salle est déjà dans votre département');
        }
        salle.departements.push({ id: departementId } as Departement);
        await this.salleRepo.save(salle);
        return { message: 'Salle ajoutée avec succès' };
    }

    // ── Classes ──
    async createClasse(dto: any, departementId: number, institutId: number) {
        const classe = this.classeRepo.create({ ...dto, departementId, institutId });
        return this.classeRepo.save(classe);
    }

    async updateClasse(id: number, dto: any, departementId: number) {
        const classe = await this.classeRepo.findOne({ where: { id, departementId } });
        if (!classe) throw new ForbiddenException("Cette classe n'appartient pas à votre département");
        Object.assign(classe, dto);
        return this.classeRepo.save(classe);
    }

    async deleteClasse(id: number, departementId: number) {
        const classe = await this.classeRepo.findOne({ where: { id, departementId } });
        if (!classe) throw new ForbiddenException("Cette classe n'appartient pas à votre département");
        return this.classeRepo.remove(classe);
    }

    // ── Enseignants ──
    async createEnseignant(dto: any, departementId: number, institutId: number) {
        return this.usersService.createEnseignant(
            dto.nom,
            dto.prenom,
            dto.email,
            dto.telephone,
            institutId,
            departementId,
        );
    }

    async updateEnseignant(id: number, dto: any, departementId: number) {
        const enseignant = await this.userRepo.findOne({ where: { id, departementId, role: 'enseignant' } });
        if (!enseignant) throw new ForbiddenException("Cet enseignant n'appartient pas à votre département");

        delete dto.password; // jamais modifiable directement ici
        Object.assign(enseignant, dto);
        return this.userRepo.save(enseignant);
    }

    async deleteEnseignant(id: number, departementId: number) {
        const enseignant = await this.userRepo.findOne({ where: { id, departementId, role: 'enseignant' } });
        if (!enseignant) throw new ForbiddenException("Cet enseignant n'appartient pas à votre département");
        return this.userRepo.remove(enseignant);
    }

    // ── Étudiants ──
    async createEtudiant(dto: any, departementId: number, institutId: number) {
        return this.etudiantService.inviterEtudiant(dto.nom, dto.email, institutId, undefined, departementId);
    }

    async updateEtudiant(id: number, dto: any, departementId: number) {
        const etudiant = await this.etudiantRepo.findOne({ where: { id, departementId } });
        if (!etudiant) throw new ForbiddenException("Cet étudiant n'appartient pas à votre département");
        Object.assign(etudiant, dto);
        return this.etudiantRepo.save(etudiant);
    }

    async deleteEtudiant(id: number, departementId: number) {
        const etudiant = await this.etudiantRepo.findOne({ where: { id, departementId } });
        if (!etudiant) throw new ForbiddenException("Cet étudiant n'appartient pas à votre département");
        etudiant.departementId = null;
        return this.etudiantRepo.save(etudiant);
    }

    async getEnseignantsDisponibles(institutId: number) {
        return this.userRepo.find({
            where: { institut: { id: institutId }, role: 'enseignant', departementId: IsNull() },
            select: ['id', 'nom', 'prenom', 'email', 'telephone'],
        });
    }

    async assignerEnseignant(id: number, departementId: number, institutId: number) {
        const enseignant = await this.userRepo.findOne({ where: { id, institut: { id: institutId }, role: 'enseignant' } });
        if (!enseignant) throw new ForbiddenException("Cet enseignant n'existe pas dans votre institut");
        if (enseignant.departementId) throw new ForbiddenException("Cet enseignant appartient déjà à un département");
        enseignant.departementId = departementId;
        return this.userRepo.save(enseignant);
    }
    async resetIdentifiantEtudiant(id: number, departementId: number) {
        const etudiant = await this.etudiantRepo.findOne({ where: { id, departementId } });
        if (!etudiant) throw new ForbiddenException("Cet étudiant n'appartient pas à votre département");
        return this.etudiantService.resetIdentifiant(id);
    }

    async getEtudiantsDisponibles(institutId: number) {
        return this.etudiantRepo.find({ where: { institutId, departementId: IsNull() } });
    }

    async assignerEtudiant(id: number, departementId: number, institutId: number) {
        const etudiant = await this.etudiantRepo.findOne({ where: { id, institutId } });
        if (!etudiant) throw new ForbiddenException("Cet étudiant n'existe pas dans votre institut");
        if (etudiant.departementId) throw new ForbiddenException("Cet étudiant appartient déjà à un département");
        etudiant.departementId = departementId;
        return this.etudiantRepo.save(etudiant);
    }

    private async verifierAppartenanceDepartement(enseignantId: number, classeId: number | null, salleId: number | null, departementId: number) {
        const enseignant = await this.userRepo.findOne({ where: { id: enseignantId, departementId } });
        if (!enseignant) throw new ForbiddenException("Cet enseignant n'appartient pas à votre département");

        if (classeId) {
            const classe = await this.classeRepo.findOne({ where: { id: classeId, departementId } });
            if (!classe) throw new ForbiddenException("Cette classe n'appartient pas à votre département");
        }

        if (salleId) {
            const salle = await this.salleRepo.findOne({
                where: { id: salleId, departements: { id: departementId } },
            });
            if (!salle) throw new ForbiddenException("Cette salle n'appartient pas à votre département");
        }
    }

    async createCreneau(dto: any, departementId: number, institutId: number) {
        await this.verifierAppartenanceDepartement(
            Number(dto.enseignantId), dto.classeId ? Number(dto.classeId) : null, dto.salleId ? Number(dto.salleId) : null, departementId,
        );
        return this.emploiService.createCreneau(
            Number(dto.enseignantId), dto.salleId ? Number(dto.salleId) : null, dto.matiere,
            dto.jour, dto.heureDebut, dto.heureFin, dto.type, dto.classeId ? Number(dto.classeId) : null, institutId,
        );
    }

    async updateCreneau(id: number, dto: any, departementId: number) {
        await this.verifierAppartenanceDepartement(
            Number(dto.enseignantId), dto.classeId ? Number(dto.classeId) : null, dto.salleId ? Number(dto.salleId) : null, departementId,
        );
        return this.emploiService.updateCreneau(
            id, Number(dto.enseignantId), dto.salleId ? Number(dto.salleId) : null, dto.matiere,
            dto.jour, dto.heureDebut, dto.heureFin, dto.type, dto.classeId ? Number(dto.classeId) : null,
        );
    }

    async deleteCreneau(id: number, departementId: number) {
        const creneau = await this.emploiRepo.findOne({ where: { id }, relations: ['classe'] });
        if (!creneau || creneau.classe?.departementId !== departementId) {
            throw new ForbiddenException("Ce créneau n'appartient pas à votre département");
        }
        return this.emploiService.deleteCreneau(id);
    }

    async importCsvEmploi(items: any[], departementId: number, institutId: number) {
        const results: { success: number; errors: string[]; supprimes: number } = { success: 0, errors: [], supprimes: 0 };

        const resolved: { item: any; enseignantId?: number; salleId?: number | null; classeId?: number | null; error?: string }[] = [];
        const enseignantsIds = new Set<number>();

        for (const item of items) {
            try {
                const { enseignantId, salleId, classeId } = await this.emploiService.resolveIds(item, institutId);
                await this.verifierAppartenanceDepartement(enseignantId, classeId, salleId, departementId);
                resolved.push({ item, enseignantId, salleId, classeId });
                enseignantsIds.add(enseignantId);
            } catch (e: any) {
                resolved.push({ item, error: e instanceof Error ? e.message : 'Erreur inconnue' });
            }
        }

        if (enseignantsIds.size > 0) {
            const creneauxASupprimer = await this.emploiRepo
                .createQueryBuilder('e')
                .leftJoin('e.enseignant', 'enseignant')
                .leftJoin('e.classe', 'classe')
                .where('classe.departementId = :departementId', { departementId })
                .andWhere('enseignant.id IN (:...ids)', { ids: Array.from(enseignantsIds) })
                .getMany();

            if (creneauxASupprimer.length > 0) {
                await this.emploiRepo.remove(creneauxASupprimer);
                results.supprimes = creneauxASupprimer.length;
            }
        }

        for (const r of resolved) {
            if (r.error) {
                results.errors.push(`Erreur sur ${r.item.matiere || 'Inconnu'} : ${r.error}`);
                continue;
            }
            try {
                await this.emploiService.createCreneau(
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

    async getContacts(departementId: number, institutId: number) {
        const enseignants = await this.userRepo.find({
            where: { departementId, role: 'enseignant' },
        });

        const admins = await this.userRepo.find({
            where: { institut: { id: institutId }, role: 'admin' }, // ✅ corrigé
        });

        return [
            ...enseignants.map((u) => ({
                id: u.id,
                nom: u.nom,
                prenom: u.prenom,
                role: 'enseignant',
            })),
            ...admins.map((u) => ({
                id: u.id,
                nom: u.nom,
                prenom: u.prenom,
                role: 'admin',
            })),
        ];
    }

    // ── Profil du responsable connecté ──
    async getProfil(userId: number) {
        const user = await this.userRepo.findOne({ where: { id: userId } });
        if (!user) throw new NotFoundException('Utilisateur introuvable');
        return {
            id: user.id,
            username: user.username,
            nom: user.nom,
            prenom: user.prenom,
            email: user.email,
            telephone: user.telephone,
        };
    }

    async updateProfil(userId: number, dto: any) {
        const user = await this.userRepo.findOne({ where: { id: userId } });
        if (!user) throw new NotFoundException('Utilisateur introuvable');

        if (dto.email && dto.email !== user.email) {
            const existe = await this.userRepo.findOne({ where: { email: dto.email } });
            if (existe && existe.id !== userId) {
                throw new BadRequestException('Cet email est déjà utilisé');
            }
        }

        // On autorise uniquement ces champs (jamais role, departementId, password...)
        user.nom = dto.nom ?? user.nom;
        user.prenom = dto.prenom ?? user.prenom;
        user.email = dto.email ?? user.email;
        user.telephone = dto.telephone ?? user.telephone;
        await this.userRepo.save(user);

        return this.getProfil(userId);
    }

    async changerMotDePasse(userId: number, ancien: string, nouveau: string) {
        if (!nouveau || nouveau.length < 6) {
            throw new BadRequestException('Le mot de passe doit contenir au moins 6 caractères');
        }
        const user = await this.userRepo.findOne({ where: { id: userId } });
        if (!user) throw new NotFoundException('Utilisateur introuvable');

        const ok = await bcrypt.compare(ancien, user.password);
        if (!ok) throw new BadRequestException('Ancien mot de passe incorrect');

        user.password = await bcrypt.hash(nouveau, 10);
        await this.userRepo.save(user);
        return { message: 'Mot de passe modifié avec succès' };
    }
}
