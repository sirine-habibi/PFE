import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany } from 'typeorm';
import { Institut } from '../instituts/institut.entity';
import { User } from '../users/users.entity';
@Entity()
export class Departement {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  nom!: string;

  @Column({ nullable: true, type: 'text' })
  description!: string;

  @ManyToOne(() => Institut, (institut) => institut.departements)
  institut!: Institut;



  @Column({ nullable: true })
  institutId!: number;


  @OneToMany(() => User, (user) => user.departement)
  responsables?: User[];
}