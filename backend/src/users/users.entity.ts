import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { Institut } from '../instituts/institut.entity';
import { Departement } from '../departements/departement.entity';
@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ unique: true })
  username!: string;

  @Column({ unique: true })
  email!: string;

  @Column()
  password!: string;

  @Column({
    type: 'varchar',
    default: 'enseignant'
  })
  role!: 'super_admin' | 'admin' | 'responsable' | 'enseignant';

  @Column()
  nom!: string;

  @Column()
  prenom!: string;

  @Column({ nullable: true })
  telephone!: string;

  // --- AJOUT POUR LE STATUT ---
  @Column({ default: true })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  /**
   * Relation avec l'Institut
   * Ajout de "eager: true" pour que le nom de l'institut soit 
   * envoyé automatiquement au frontend sans faire de query complexe.
   */
  @ManyToOne(() => Institut, (institut) => institut.users, {
    nullable: true,
    onDelete: 'SET NULL',
    eager: true // Très utile pour ton tableau React
  })
  @JoinColumn({ name: 'institutId' })
  institut!: Institut;

  @Column({ nullable: true })
  departementId!: number;

  @ManyToOne(() => Departement, { nullable: true, eager: false })
  @JoinColumn({ name: 'departementId' })
  departement?: Departement;

  @OneToMany(() => User, (user) => user.institut)
  users!: User[];

  @Column({ default: false })
  isBlocked!: boolean;

  // users.entity.ts
  @Column({ type: 'timestamp', nullable: true })
  lastLogin!: Date;

  @Column({ nullable: true })
  resetCode!: string;

  @Column({ type: 'timestamp', nullable: true })
  resetCodeExpires!: Date;
}