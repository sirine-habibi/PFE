

import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, ManyToOne, JoinColumn, Index } from 'typeorm';
import { Salle } from '../../salles/salle.entity';

@Entity('lectures_capteurs')
@Index(['deviceId', 'capteur', 'timestamp'])
export class LectureCapteur {
    @PrimaryGeneratedColumn()
    id!: number;

    /**
     * Identifiant du noeud ESP8266 emetteur (extrait du topic MQTT).
     * Duplique volontairement salleId pour garder l'historique
     * meme si la salle est renommee/reassociee plus tard.
     */
    @Column()
    @Index()
    deviceId!: string;

    @Column({ nullable: true })
    salleId?: number | null;

    @ManyToOne(() => Salle, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'salleId' })
    salle?: Salle | null;

    /**
     * Cle du capteur : temperature, humidite, luminosite,
     * audio_raw, audio_voltage, audio_peak_to_peak
     */
    @Column()
    capteur!: string;

    @Column('float')
    valeur!: number;

    @CreateDateColumn()
    timestamp!: Date;
}