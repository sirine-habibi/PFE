import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { User } from '../users/users.entity';
import { Departement } from '../departements/departement.entity';
@Entity()
export class Institut {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  nom!: string;

  @Column()
  ville!: string;

  @Column()
  adresse!: string;

  @Column({ nullable: true })
  logo!: string;

  @Column({ type: 'int', default: 0 })
  effectif!: number;

  @Column({ type: 'int', default: 0 })
  nbDepartements!: number;

  @Column({ type: 'int', default: 0 })
  nbSalles!: number;

  @Column({ default: 'Actif' })
  status!: string;

  @OneToMany(() => User, (user) => user.institut, { 
    cascade: true,
  })
  users!: User[];

  @OneToMany(() => Departement, (departement) => departement.institut, { 
    cascade: true,
  })
  departements!: Departement[];

  // institut.entity.ts
  @Column({ type: 'float', nullable: true })
  latitude!: number;

  @Column({ type: 'float', nullable: true })
  longitude!: number;

  // ✅ Ajouter ces colonnes de configuration
  @Column({ type: 'varchar', default: '08:00' })
  heureDebutJournee!: string;

  @Column({ type: 'varchar', default: '18:00' })
  heureFinJournee!: string;

  @Column({ type: 'varchar', default: '12:00' })
  heureDebutPause!: string;

  @Column({ type: 'varchar', default: '14:00' })
  heureFinPause!: string;

  @Column({ type: 'int', default: 90 })
  dureeCreneauMinutes!: number; // 90 = 1h30
}
