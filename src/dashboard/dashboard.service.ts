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
    };
  }
}