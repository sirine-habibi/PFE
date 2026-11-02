import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from 'typeorm';

@Entity('alertes_capteurs')
export class AlerteCapteur {
    @PrimaryGeneratedColumn() id!: number;
    @Index() @Column({ type: 'int' }) institutId!: number;
    @Index() @Column({ type: 'int' }) salleId!: number;
    @Column() salleNom!: string;
    @Column() deviceId!: string;
    @Column() capteur!: string;
    @Column() capteurLabel!: string;
    @Column({ type: 'float' }) valeur!: number;
    @Column({ type: 'float', nullable: true }) seuilMin!: number | null;
    @Column({ type: 'float', nullable: true }) seuilMax!: number | null;
    @Column({ default: '' }) unite!: string;
    @Column({ default: false }) resolue!: boolean;
    @Column({ type: 'timestamp', nullable: true }) resolueAt!: Date | null;
    @Column({ default: false }) vue!: boolean;
    @Column({ default: false }) escaladee!: boolean;
    @CreateDateColumn() createdAt!: Date;
}