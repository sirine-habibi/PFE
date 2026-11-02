import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Institut } from '../instituts/institut.entity';
import { Departement } from '../departements/departement.entity';
import { Classe } from '../classes/classe.entity';

@Entity('etudiants')
export class Etudiant {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  nom!: string;

  @Column({ unique: true })
  email!: string;

  @Column({ unique: true })
  identifiant!: string;

  @Column({ unique: true })
  token!: string;

  @Column({ type: 'varchar', nullable: true })
  prenom!: string;

  @Column({ type: 'varchar', nullable: true })
  cin!: string;

  @Column({ type: 'varchar', nullable: true })
  photo!: string;
  @Column({ default: 'invite' })
  statut!: 'invite' | 'complet';

  @Column({ nullable: true })
  institutId!: number;

  @Column({ nullable: true })
  departementId!: number | null;

  @ManyToOne(() => Departement, { nullable: true })
  @JoinColumn({ name: 'departementId' })
  departement?: Departement;

  @ManyToOne(() => Institut, { nullable: true })
  @JoinColumn({ name: 'institutId' })
  institut!: Institut;

  @CreateDateColumn()
  createdAt!: Date;

  @Column({ type: 'int', nullable: true })
  classeId!: number | null;

  @ManyToOne(() => Classe, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'classeId' })
  classe?: Classe | null;
}
