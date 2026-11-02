import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, CreateDateColumn, JoinColumn } from 'typeorm';
import { User } from '../users/users.entity';
import { Salle } from '../salles/salle.entity';
import { Institut } from '../instituts/institut.entity';
import { Classe } from '../classes/classe.entity';

@Entity('emploi')
export class Emploi {
  @PrimaryGeneratedColumn()
  id!: number;

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  enseignant!: User;

  // Rendu optionnel pour la pause
  @ManyToOne(() => Salle, { eager: true, onDelete: 'CASCADE', nullable: true })
  salle?: Salle | null; 

  // Rendu optionnel pour la pause
  @Column({ nullable: true })
  matiere?: string;

  @Column({ default: 'Cours' }) 
  type!: string; 

  @Column()
  jour!: string; 

  @Column({ type: 'time' })
  heureDebut!: string; 

  @Column({ type: 'time' })
  heureFin!: string; 

@ManyToOne(() => Classe, {
  nullable: true,
  eager: true,
})
@JoinColumn({ name: 'classeId' })
classe?: Classe;

@Column({ nullable: true })
classeId?: number;

  @CreateDateColumn()
  createdAt!: Date;

  // ✅ La relation institut doit exister dans l'entité
@ManyToOne(() => Institut, { nullable: true })
@JoinColumn({ name: 'institutId' })
institut!: Institut;

@Column({ nullable: true })
institutId!: number;
}