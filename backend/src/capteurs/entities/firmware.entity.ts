import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('firmwares')
export class Firmware {
    @PrimaryGeneratedColumn() id!: number;

    @Column({ type: 'varchar', length: 32, unique: true }) version!: string;
    @Column({ type: 'varchar' }) filename!: string;
    @Column({ type: 'varchar', nullable: true }) notes!: string | null;
    @Column({ type: 'int' }) size!: number;
    @Column({ type: 'boolean', default: false }) active!: boolean;

    @CreateDateColumn() uploadedAt!: Date;
}