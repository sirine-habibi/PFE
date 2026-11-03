import { Entity, PrimaryColumn, Column, UpdateDateColumn } from 'typeorm';

@Entity('seuils_capteurs')
export class SeuilCapteur {
    @PrimaryColumn({ type: 'varchar', length: 32 }) capteur!: string; // temperature | humidite | luminosite | audio_peak_to_peak
    @Column({ type: 'varchar' }) label!: string;
    @Column({ type: 'varchar', default: '' }) unite!: string;
    @Column({ type: 'float', nullable: true }) min!: number | null;
    @Column({ type: 'float', nullable: true }) max!: number | null;
    @Column({ default: true }) actif!: boolean;
    @UpdateDateColumn() updatedAt!: Date;
}