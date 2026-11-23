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

@Entity('detections_posture')
export class DetectionPosture {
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

    @Column({ type: 'varchar' })
    classePosture!: string;

    @Column({ type: 'float' })
    confiance!: number;

    @Column({ type: 'float' })
    x1!: number;

    @Column({ type: 'float' })
    y1!: number;

    @Column({ type: 'float' })
    x2!: number;

    @Column({ type: 'float' })
    y2!: number;

    @CreateDateColumn()
    dateDetection!: Date;
}