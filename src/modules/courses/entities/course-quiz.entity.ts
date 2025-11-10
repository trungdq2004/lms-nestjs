import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { Course } from './course.entity';
import { Quiz } from './course-detail.entities';
import { CourseWeek } from './course-week.entity';

@Entity('course_quizzes')
export class CourseQuiz {
  @PrimaryGeneratedColumn({ name: 'course_quiz_id' })
  courseQuizId: number;

  @Column({ name: 'course_id' })
  courseId: number;

  @Column({ name: 'quiz_id' })
  quizId: number;

  @Column({ name: 'week_id', nullable: true })
  weekId?: number;

  @CreateDateColumn({ name: 'added_at', type: 'timestamptz' })
  addedAt: Date;

  // Relations
  @ManyToOne(() => Course, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course?: Course;

  @ManyToOne(() => Quiz, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'quiz_id' })
  quiz?: Quiz;

  @ManyToOne(() => CourseWeek, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'week_id' })
  week?: CourseWeek;
}

