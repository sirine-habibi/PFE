import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, OneToOne, JoinColumn, Index } from 'typeorm';
import { Institut } from '../../instituts/institut.entity';
import { Salle } from '../../salles/salle.entity';

export type DeviceEtat = 'detecte' | 'assigne';
export type DeviceStatus = 'online' | 'offline';
export type OtaStatus = 'idle' | 'pending' | 'updating' | 'success' | 'failed';

@Entity('devices')
export class Device {
    @PrimaryGeneratedColumn() id!: number;

    @Index({ unique: true }) @Column({ type: 'varchar' }) deviceId!: string;

    @Column({ type: 'varchar', length: 16, default: 'detecte' }) etat!: DeviceEtat;
    @Column({ type: 'varchar', length: 8, default: 'offline' }) status!: DeviceStatus;
    @Column({ type: 'boolean', default: true }) actif!: boolean;               // ★ NOUVEAU — pause temporaire

    @Column({ type: 'boolean', default: false }) archive!: boolean;            // ★ NOUVEAU — panne définitive
    @Column({ type: 'timestamp', nullable: true }) archivedAt!: Date | null;   // ★ NOUVEAU
    @Column({ type: 'varchar', length: 255, nullable: true }) archiveRaison!: string | null; // ★ NOUVEAU

    @Column({ type: 'int', nullable: true }) institutId!: number | null;
    @ManyToOne(() => Institut, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'institutId' }) institut?: Institut | null;

    @Column({ type: 'int', nullable: true, unique: true }) salleId!: number | null;
    @OneToOne(() => Salle, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'salleId' }) salle?: Salle | null;

    @Column({ type: 'timestamp', nullable: true }) lastSeen!: Date | null;
    @CreateDateColumn() createdAt!: Date;

    @Column({ type: 'varchar', length: 32, nullable: true }) firmwareVersion!: string | null;
    @Column({ type: 'varchar', length: 16, default: 'idle' }) otaStatus!: OtaStatus;
    @Column({ type: 'timestamp', nullable: true }) otaRequestedAt!: Date | null;
    @Column({ type: 'varchar', length: 255, nullable: true }) otaError!: string | null;
}