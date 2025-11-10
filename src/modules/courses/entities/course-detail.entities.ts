import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Course } from './course.entity';
import { Enrollment } from './enrollment.entity';
import { CourseWeek } from './course-week.entity';
import { User } from '../../users/entities/users.entity';

@Entity('lessons')
export class Lesson {
  @PrimaryGeneratedColumn({ name: 'lesson_id' })
  lessonId: number;

  @Column({ name: 'course_id' })
  courseId: number;

  @Column({ name: 'week_id' })
  weekId: number;

  @Column({
    name: 'content_type',
    type: 'enum',
    enum: ['video', 'document', 'quiz'],
    default: 'video',
  })
  contentType: string;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'video_url', type: 'text', nullable: true })
  videoUrl?: string;

  @Column({ name: 'document_url', type: 'text', nullable: true })
  documentUrl?: string;

  @Column({
    name: 'document_filename',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  documentFilename?: string;

  @Column({
    name: 'document_file_type',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  documentFileType?: string;

  @Column({ name: 'document_file_size', type: 'bigint', nullable: true })
  documentFileSize?: number;

  @Column({ name: 'visible_from', type: 'timestamptz', nullable: true })
  visibleFrom?: Date | null;

  @Column({ name: 'visible_to', type: 'timestamptz', nullable: true })
  visibleTo?: Date | null;

  @Column({ name: 'order_index', type: 'int' })
  orderIndex: number;

  @Column({
    type: 'enum',
    enum: ['archived', 'draft', 'published'],
    default: 'draft',
  })
  status: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  // Relations
  @ManyToOne(() => Course, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'course_id' })
  course?: Course;

  @ManyToOne(() => CourseWeek, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'week_id' })
  week?: CourseWeek;

  @OneToMany(() => LessonAttachment, (attachment) => attachment.lesson)
  attachments?: LessonAttachment[];

  @OneToMany(() => LessonProgress, (progress) => progress.lesson)
  progress?: LessonProgress[];
}

@Entity('lesson_attachments')
export class LessonAttachment {
  @PrimaryGeneratedColumn({ name: 'attachment_id' })
  attachmentId: number;

  @Column({ name: 'lesson_id' })
  lessonId: number;

  @Column({ type: 'varchar', length: 255 })
  filename: string;

  @Column({ name: 'file_url', type: 'text' })
  fileUrl: string;

  @Column({ name: 'file_type', type: 'varchar', length: 100, nullable: true })
  fileType?: string;

  @Column({ name: 'file_size', type: 'bigint', nullable: true })
  fileSize?: number;

  @CreateDateColumn({ name: 'uploaded_at', type: 'timestamptz' })
  uploadedAt: Date;

  // Relations
  @ManyToOne(() => Lesson, (lesson) => lesson.attachments)
  @JoinColumn({ name: 'lesson_id' })
  lesson?: Lesson;
}

@Entity('lesson_progress')
export class LessonProgress {
  @PrimaryGeneratedColumn({ name: 'progress_id' })
  progressId: number;

  @Column({ name: 'enrollment_id' })
  enrollmentId: number;

  @Column({ name: 'lesson_id' })
  lessonId: number;

  @Column({
    type: 'enum',
    enum: ['not_started', 'in_progress', 'completed'],
    default: 'not_started',
  })
  status: string;

  @Column({ name: 'watched_duration', type: 'int', default: 0 })
  watchedDuration: number;

  @Column({ name: 'total_duration', type: 'int', default: 0 })
  totalDuration: number;

  @Column({ name: 'started_at', type: 'timestamptz', nullable: true })
  startedAt?: Date;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt?: Date;

  @Column({ name: 'last_accessed', type: 'timestamptz', nullable: true })
  lastAccessed?: Date;

  // Relations
  @ManyToOne(() => Enrollment)
  @JoinColumn({ name: 'enrollment_id' })
  enrollment?: Enrollment;

  @ManyToOne(() => Lesson)
  @JoinColumn({ name: 'lesson_id' })
  lesson?: Lesson;
}

@Entity('assignments')
export class Assignment {
  @PrimaryGeneratedColumn({ name: 'assignment_id' })
  assignmentId: number;

  @Column({ name: 'course_id' })
  courseId: number;

  @Column({ name: 'week_id', nullable: true })
  weekId?: number;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'max_score', type: 'int', default: 100 })
  maxScore: number;

  @Column({ name: 'due_date', type: 'timestamptz', nullable: true })
  dueDate?: Date;

  @Column({
    type: 'enum',
    enum: ['draft', 'published', 'archived'],
    default: 'draft',
  })
  status: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  // Relations
  @ManyToOne(() => Course, { onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'course_id' })
  course?: Course;

  @ManyToOne(() => CourseWeek, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'week_id' })
  week?: CourseWeek;

  @OneToMany(() => Submission, (submission) => submission.assignment)
  submissions?: Submission[];
}

@Entity('submissions')
export class Submission {
  @PrimaryGeneratedColumn({ name: 'submission_id' })
  submissionId: number;

  @Column({ name: 'assignment_id' })
  assignmentId: number;

  @Column({ name: 'user_id' })
  userId: number;

  @Column({ name: 'attachment_url', type: 'text', nullable: true })
  attachmentUrl?: string;

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  score?: number;

  @Column({ type: 'text', nullable: true })
  feedback?: string;

  @Column({
    type: 'enum',
    enum: ['submitted', 'graded', 'late'],
    default: 'submitted',
  })
  status: string;

  @CreateDateColumn({ name: 'submitted_at', type: 'timestamptz' })
  submittedAt: Date;

  @Column({ name: 'graded_at', type: 'timestamptz', nullable: true })
  gradedAt?: Date;

  // Relations
  @ManyToOne(() => Assignment)
  @JoinColumn({ name: 'assignment_id' })
  assignment?: Assignment;
}

@Entity('quizzes')
export class Quiz {
  @PrimaryGeneratedColumn({ name: 'quiz_id' })
  quizId: number;

  // Không có course_id trực tiếp vì sử dụng bảng trung gian course_quizzes

  @Column({ name: 'created_by', type: 'int', nullable: true })
  createdBy?: number | null;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ name: 'slug', length: 255, unique: true })
  slug: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'time_limit_minutes', type: 'int', default: 60 })
  timeLimitMinutes: number;

  @Column({ name: 'max_attempts', type: 'int', default: 3 })
  maxAttempts: number;

  @Column({ name: 'passing_percentage', type: 'int', default: 70 })
  passingPercentage: number;

  @Column({ name: 'points_per_question', type: 'int', default: 1 })
  pointsPerQuestion: number;

  @Column({ name: 'shuffle_questions', type: 'boolean', default: false })
  shuffleQuestions: boolean;

  @Column({ name: 'shuffle_answers', type: 'boolean', default: false })
  shuffleAnswers: boolean;

  @Column({ name: 'show_points', type: 'boolean', default: true })
  showPoints: boolean;

  @Column({ name: 'show_answers', type: 'boolean', default: false })
  showAnswers: boolean;

  @Column({
    type: 'enum',
    enum: ['draft', 'published', 'archived'],
    default: 'draft',
  })
  status: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  // Relations
  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by' })
  creator?: User | null;

  @OneToMany(() => QuizQuestion, (question) => question.quiz)
  questions?: QuizQuestion[];

  @OneToMany(() => QuizAttempt, (attempt) => attempt.quiz)
  attempts?: QuizAttempt[];
}

@Entity('quiz_questions')
export class QuizQuestion {
  @PrimaryGeneratedColumn({ name: 'question_id' })
  questionId: number;

  @Column({ name: 'quiz_id' })
  quizId: number;

  @Column({ name: 'question_text', type: 'text' })
  questionText: string;

  @Column({
    name: 'question_type',
    type: 'enum',
    enum: [
      'multiple_choice',
      'ordering',
      'true_false',
      'short_answer',
      'essay',
    ],
  })
  questionType: string;

  @Column({ name: 'question_image', type: 'text', nullable: true })
  questionImage?: string;

  @Column({ type: 'jsonb', nullable: true })
  options?: any;

  @Column({ name: 'correct_answer', type: 'text', nullable: true })
  correctAnswer?: string;

  @Column({ type: 'int', default: 1 })
  points: number;

  @Column({ type: 'boolean', default: true })
  required: boolean;

  @Column({ name: 'order_index', type: 'int', default: 0 })
  orderIndex: number;

  // Relations
  @ManyToOne(() => Quiz, (quiz) => quiz.questions)
  @JoinColumn({ name: 'quiz_id' })
  quiz?: Quiz;
}

@Entity('quiz_attempts')
export class QuizAttempt {
  @PrimaryGeneratedColumn({ name: 'attempt_id' })
  attemptId: number;

  @Column({ name: 'quiz_id' })
  quizId: number;

  @Column({ name: 'user_id' })
  userId: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  score?: number;

  @Column({ name: 'time_taken_minutes', type: 'int', nullable: true })
  timeTakenMinutes?: number;

  @Column({ type: 'jsonb', nullable: true })
  answer?: any;

  @Column({
    type: 'enum',
    enum: ['in_progress', 'completed', 'abandoned'],
    default: 'in_progress',
  })
  status: string;

  @CreateDateColumn({ name: 'started_at', type: 'timestamptz' })
  startedAt: Date;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt?: Date;

  // Relations
  @ManyToOne(() => Quiz)
  @JoinColumn({ name: 'quiz_id' })
  quiz?: Quiz;
}
