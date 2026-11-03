import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Departement } from '../departements/departement.entity';
import { Institut } from '../instituts/institut.entity';

@Entity('classes')
export class Classe {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  nom!: string;

  @Column({ nullable: true })
  niveau!: string;

  @Column({ nullable: true })
  institutId!: number;

  @ManyToOne(() => Institut, { nullable: true })
  @JoinColumn({ name: 'institutId' })
  institut!: Institut;

  @Column({ nullable: true })
  departementId!: number;

  @ManyToOne(() => Departement, { nullable: true, eager: true })
  @JoinColumn({ name: 'departementId' })
  departement!: Departement;

  @CreateDateColumn()
  createdAt!: Date;
}