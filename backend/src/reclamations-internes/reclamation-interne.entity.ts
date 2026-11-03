import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { User } from '../users/users.entity';

@Entity('reclamations_internes')
export class ReclamationInterne {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column()
    titre!: string;

    @Column('text')
    description!: string;

    @Column({ type: 'enum', enum: ['technique', 'compte', 'materiel', 'autre'], default: 'autre' })
    categorie!: string;

    @Column({ type: 'enum', enum: ['basse', 'moyenne', 'haute', 'urgente'], default: 'moyenne' })
    priorite!: string;

    @Column({ type: 'enum', enum: ['ouverte', 'en_cours', 'resolue', 'rejetee', 'transferee'], default: 'ouverte' })
    statut!: string;

    @ManyToOne(() => User, { eager: true, nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'responsableId' })
    responsable!: User;

    @Column({ nullable: true })
    responsableId!: number;

    @ManyToOne(() => User, { eager: true, nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'adminId' })
    admin!: User;

    @Column({ nullable: true })
    adminId!: number;

    @Column()
    institutId!: number;

    @Column({ nullable: true, type: 'text' })
    reponseAdmin!: string;

    @Column({ nullable: true })
    reclamationTransfereeId!: number;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;
}