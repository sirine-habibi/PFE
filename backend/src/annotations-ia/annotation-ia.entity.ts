
import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    ManyToOne,
    JoinColumn,
} from 'typeorm';

import { Etudiant } from '../etudiants/etudiant.entity';
import { Emploi } from '../emploi/emploi.entity';

export enum EtatAttention {
    ATTENTIF = 'ATTENTIF',
    DISTRAIT = 'DISTRAIT',
    SOMNOLENT = 'SOMNOLENT',
    INDETERMINE = 'INDETERMINE',
}

@Entity('annotations_ia')
export class AnnotationIA {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column()
    etudiantId!: number;

    @ManyToOne(() => Etudiant, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'etudiantId' })
    etudiant!: Etudiant;

    @Column()
    emploiId!: number;

    @ManyToOne(() => Emploi, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'emploiId' })
    emploi!: Emploi;

    @Column({
        type: 'enum',
        enum: EtatAttention,
    })
    etatAttention!: EtatAttention;

    @Column({ type: 'varchar', nullable: true })
    emotion!: string | null;

    @Column({ type: 'varchar', nullable: true })
    engagement!: string | null;

    @CreateDateColumn()
    dateDetection!: Date;
}
