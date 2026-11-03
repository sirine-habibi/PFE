import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn, OneToOne,
  JoinColumn, ManyToOne
} from 'typeorm';
import { Salle } from '../salles/salle.entity';
import { Institut } from '../instituts/institut.entity';

// ✅ Enum pour l'état réel de la caméra
export enum CameraEtat {
  SERVICE = 'service',
  DISPONIBLE = 'disponible',
  PANNE = 'panne',
}

@Entity('cameras')
export class Camera {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  nom!: string;

  @Column()
  type!: string; // USB, IP, RTSP, NVR

  @Column({ nullable: true }) // ✅ nullable pour USB
  urlStream!: string;

  @Column({ nullable: true })
  resolution!: string;

  @Column({ default: 'Active' })
  statut!: string;

  @Column({ nullable: true })
  description!: string;


  @Column({ nullable: true })
  nvrIp!: string;

  @Column({ nullable: true, select: false }) // select:false = ne remonte pas dans les requêtes classiques (sécurité)
  nvrPass!: string;

  @Column({ nullable: true, default: '1' })
  nvrChannel!: string;


  @Column({
    type: 'varchar',
    default: CameraEtat.DISPONIBLE,
  })
  etat!: CameraEtat;


  @Column({ type: 'timestamp', nullable: true })
  derniereVerification!: Date;


  @Column({ default: 0 })
  echecsConsecutifs!: number;

  @OneToOne(() => Salle, (salle) => salle.camera)
  salle!: Salle;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @Column({ default: false })
  estAffectee!: boolean;

  @Column({ default: true })
  fonctionneDansSalle!: boolean;

  @ManyToOne(() => Institut, { nullable: true })
  @JoinColumn({ name: 'institutId' })
  institut!: Institut;

  @Column({ nullable: true })
  institutId!: number;
}