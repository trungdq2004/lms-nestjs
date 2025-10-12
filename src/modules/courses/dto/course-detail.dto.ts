import {
  IsOptional,
  IsString,
  IsNumber,
  IsDateString,
  IsEnum,
} from 'class-validator';

export enum LessonStatus {
  NOT_STARTED = 'not_started',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
}

export enum ProgressStatus {
  NOT_STARTED = 'not_started',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
}

export enum AssignmentStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  CLOSED = 'closed',
}

export enum SubmissionStatus {
  SUBMITTED = 'submitted',
  GRADED = 'graded',
  LATE = 'late',
}

export enum QuizStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
}

export enum AttemptStatus {
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  ABANDONED = 'abandoned',
}

// Course Detail DTOs
export class CourseDetailDto {
  @IsNumber()
  courseId: number;

  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  thumbnailUrl?: string;

  @IsEnum(['draft', 'published', 'closed'])
  status: string;

  @IsNumber()
  enrollmentCount: number;

  @IsOptional()
  @IsString()
  academicYear?: string;

  @IsDateString()
  createdAt: string;

  @IsDateString()
  updatedAt: string;

  @IsOptional()
  @IsDateString()
  publishedAt?: string;

  // Teacher info
  teacher?: {
    userId: number;
    firstName: string;
    lastName: string;
    email: string;
  };

  // Category info
  category?: {
    categoryId: number;
    name: string;
    slug: string;
  };

  // Enrollment info (for students)
  enrollment?: {
    enrollmentId: number;
    status: string;
    progressPercentage: number;
    enrolledAt: string;
    completedAt?: string;
    lastAccessed?: string;
  };
}

export class LessonWithProgressDto {
  @IsNumber()
  lessonId: number;

  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  content?: string;

  @IsOptional()
  @IsString()
  videoUrl?: string;

  @IsNumber()
  orderIndex: number;

  @IsEnum(['closed', 'draft', 'published'])
  status: string;

  @IsDateString()
  createdAt: string;

  @IsDateString()
  updatedAt: string;

  // Progress info (for enrolled students)
  progress?: {
    progressId: number;
    status: ProgressStatus;
    watchedDuration: number;
    totalDuration: number;
    startedAt?: string;
    completedAt?: string;
    lastAccessed?: string;
  };

  // Attachments
  attachments?: {
    attachmentId: number;
    filename: string;
    fileUrl: string;
    fileType: string;
    fileSize: number;
    uploadedAt: string;
  }[];
}

export class AssignmentWithSubmissionDto {
  @IsNumber()
  assignmentId: number;

  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNumber()
  maxScore: number;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsEnum(['draft', 'published', 'closed'])
  status: string;

  @IsDateString()
  createdAt: string;

  @IsDateString()
  updatedAt: string;

  // Submission info (for enrolled students)
  submission?: {
    submissionId: number;
    attachmentUrl?: string;
    score?: number;
    feedback?: string;
    status: SubmissionStatus;
    submittedAt: string;
    gradedAt?: string;
  };
}

export class QuizWithAttemptDto {
  @IsNumber()
  quizId: number;

  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNumber()
  timeLimitMinutes: number;

  @IsNumber()
  maxAttempts: number;

  @IsNumber()
  passingScore: number;

  @IsEnum(['draft', 'published'])
  status: string;

  @IsDateString()
  createdAt: string;

  @IsDateString()
  updatedAt: string;

  // Attempt info (for enrolled students)
  attempts?: {
    attemptId: number;
    score?: number;
    timeTakenMinutes?: number;
    status: AttemptStatus;
    startedAt: string;
    completedAt?: string;
  }[];

  // Questions count
  questionCount?: number;
}

export class CourseProgressDto {
  @IsNumber()
  totalLessons: number;

  @IsNumber()
  completedLessons: number;

  @IsNumber()
  totalAssignments: number;

  @IsNumber()
  submittedAssignments: number;

  @IsNumber()
  totalQuizzes: number;

  @IsNumber()
  completedQuizzes: number;

  @IsNumber()
  overallProgress: number;

  @IsNumber()
  averageScore?: number;

  @IsDateString()
  lastAccessed?: string;
}
