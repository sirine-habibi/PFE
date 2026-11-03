import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { User } from '../users/users.entity';

@Entity('messages')
export class Message {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  contenu!: string;

  @Column()
  senderId!: number;

  @Column()
  receiverId!: number;

  @Column({ default: false })
  lu!: boolean;

  @CreateDateColumn()
  createdAt!: Date;
}