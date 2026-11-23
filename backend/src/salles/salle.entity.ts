import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, OneToOne, JoinColumn, ManyToOne, ManyToMany, JoinTable } from 'typeorm';
import { Camera } from '../cameras/camera.entity';
import { Institut } from '../instituts/institut.entity';
import { Departement } from '../departements/departement.entity';

@Entity('salles')
export class Salle {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ unique: true })
  nom!: string;

  @Column()
  capacite!: number;

  @Column({ type: 'varchar', nullable: true })
  type!: string;

  @Column({ type: 'varchar', nullable: true })
  description!: string;

  @Column({ default: true })
  isActive!: boolean;

  @OneToOne(() => Camera, (camera) => camera.salle, { nullable: true, eager: true })
  @JoinColumn({ name: 'camera_id' })
  camera?: Camera | null;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => Institut, { nullable: true })
  @JoinColumn({ name: 'institutId' })
  institut!: Institut;

  @Column({ type: 'int', nullable: true })
  institutId!: number;

  @Column({ type: 'int', nullable: true })
  departementId!: number | null;

  @ManyToMany(() => Departement)
  @JoinTable({
    name: 'salles_departements',
    joinColumn: { name: 'salleId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'departementId', referencedColumnName: 'id' },
  })
  departements!: Departement[];

  // ============================================================
  // ★ LIAISON AVEC LE NOEUD IoT (ESP8266 SmartClass)
  // ============================================================

  @Column({ type: 'varchar', unique: true, nullable: true })
  deviceId?: string | null;

  @Column({ type: 'varchar', default: 'offline' })
  deviceStatus!: string;

  @Column({ type: 'timestamp', nullable: true })
  deviceLastSeen?: Date | null;

  @Column({ type: 'jsonb', nullable: true })
  lastReadings?: Record<string, number> | null;


  // ★ NOUVEAU : seuils d'alerte configurables, un par salle
  @Column({ type: 'jsonb', nullable: true })
  seuils?: {
    tempMin?: number;
    tempMax?: number;
    humMin?: number;
    humMax?: number;
    luxMin?: number;
    luxMax?: number;
    audioMax?: number;
  } | null;



  // ============================================================
  // AUTHENTIFICATION DU SERVICE IA DE LA SALLE
  // ============================================================

  @Column({ type: 'varchar', unique: true, nullable: true })
  aiDeviceId!: string | null;

  @Column({ type: 'varchar', nullable: true, select: false })
  aiDeviceSecretHash!: string | null;

  @Column({ type: 'varchar', default: 'offline' })
  aiDeviceStatus!: string;

  @Column({ type: 'timestamp', nullable: true })
  aiDeviceLastSeen!: Date | null;
}