
import {
    Entity,
    Column,
    PrimaryGeneratedColumn,
    CreateDateColumn,
    ManyToOne,
    JoinColumn,
    Index,
} from 'typeorm';

import { Etudiant } from '../etudiants/etudiant.entity';
import { Emploi } from '../emploi/emploi.entity';

export enum StatutPresence {
    PRESENT = 'PRESENT',
    RETARD = 'RETARD',
    ABSENT = 'ABSENT',
}

export enum SourcePresence {
    IA = 'IA',
    MANUEL = 'MANUEL',
}

@Entity('presences')
@Index(
    ['etudiantId', 'emploiId', 'dateSeance'],
    { unique: true },
)
export class Presence {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column()
    etudiantId!: number;

    @ManyToOne(() => Etudiant, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'etudiantId' })
    etudiant!: Etudiant;

    @Column()
    emploiId!: number;

    @ManyToOne(() => Emploi)
    @JoinColumn({ name: 'emploiId' })
    emploi!: Emploi;

    @Column({ type: 'date' })
    dateSeance!: string;

    @Column({ type: 'timestamptz', nullable: true })
    heureArrivee!: Date | null;

    @Column({
        type: 'enum',
        enum: StatutPresence,
        default: StatutPresence.PRESENT,
    })
    statut!: StatutPresence;

    @Column({
        type: 'enum',
        enum: SourcePresence,
        default: SourcePresence.IA,
    })
    source!: SourcePresence;

    @CreateDateColumn()
    createdAt!: Date;
}
