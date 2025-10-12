import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Unique,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../../users/entities/users.entity';
import { Course } from './course.entity';

@Entity('enrollments')
@Unique(['userId', 'courseId'])
export class Enrollment {
  @PrimaryGeneratedColumn({ name: 'enrollment_id' })
  enrollmentId: number;

  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  @Column({ name: 'course_id', type: 'int' })
  courseId: number;

  @Column({
    type: 'enum',
    enum: ['enrolled', 'cancelled', 'completed'],
    default: 'enrolled',
  })
  status: string;

  @Column({
    name: 'progress_percentage',
    type: 'int',
    default: 0,
  })
  progressPercentage: number;

  @CreateDateColumn({ name: 'enrolled_at' })
  enrolledAt: Date;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt?: Date;

  @Column({ name: 'last_accessed', type: 'timestamptz', nullable: true })
  lastAccessed?: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => Course, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course: Course;
}
