import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  JoinColumn,
  ManyToOne,
} from 'typeorm';
import { User } from './users.entity';
import { Major } from './major.entity';

@Entity('student_profiles')
export class StudentProfile {
  @PrimaryGeneratedColumn({ name: 'profile_id' })
  profileId: number;

  @Column({ name: 'user_id', type: 'int', unique: true })
  userId: number;

  @Column({ name: 'student_code', type: 'varchar', length: 20, unique: true })
  studentCode: string;

  @Column({ name: 'major_id', type: 'int', nullable: true })
  majorId?: number;

  @Column({ name: 'date_of_birth', type: 'date', nullable: true })
  dateOfBirth?: Date;

  @Column({ name: 'address', type: 'text', nullable: true })
  address?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => Major, { onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'major_id' })
  major?: Major;
}
