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
  ARCHIVED = 'archived',
}

export enum SubmissionStatus {
  SUBMITTED = 'submitted',
  GRADED = 'graded',
  LATE = 'late',
}

export enum QuizStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  ARCHIVED = 'archived',
}

export enum AttemptStatus {
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  ABANDONED = 'abandoned',
}

// Các DTO chi tiết khóa học
export class CourseDetailDto {
  @IsNumber()
  courseId: number;

  @IsString()
  title: string;

  @IsString()
  slug: string;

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

  // Thông tin giáo viên
  teachers?: {
    userId: number;
    firstName: string;
    lastName: string;
    email: string;
    isPrimary: boolean;
    assignedAt: string;
  }[];

  // Thông tin giáo viên chính
  primaryTeacher?: {
    userId: number;
    firstName: string;
    lastName: string;
    email: string;
  };

  // Thông tin đăng ký (dành cho học sinh)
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

  @IsOptional()
  @IsNumber()
  weekId?: number;

  @IsOptional()
  @IsString()
  contentType?: string;

  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  videoUrl?: string;

  @IsOptional()
  @IsString()
  documentUrl?: string;

  @IsOptional()
  @IsString()
  documentFilename?: string;

  @IsOptional()
  @IsString()
  documentFileType?: string;

  @IsOptional()
  @IsNumber()
  documentFileSize?: number;

  @IsNumber()
  orderIndex: number;

  @IsEnum(['archived', 'draft', 'published'])
  status: string;

  // isHidden đã bị xóa

  @IsDateString()
  createdAt: string;

  @IsDateString()
  updatedAt: string;

  // Thông tin tiến độ (dành cho học sinh đã đăng ký)
  progress?: {
    progressId: number;
    status: ProgressStatus;
    watchedDuration: number;
    totalDuration: number;
    startedAt?: string;
    completedAt?: string;
    lastAccessed?: string;
  };

  // Tài liệu đính kèm
  attachments?: {
    attachmentId: number;
    filename: string;
    fileUrl: string;
    fileType: string;
    fileSize: number;
    uploadedAt: string;
  }[];
}

export class WeekWithLessonsDto {
  weekId: number;
  title: string;
  description?: string;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
  lessons: LessonWithProgressDto[];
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

  @IsEnum(['draft', 'published', 'archived'])
  status: string;

  @IsDateString()
  createdAt: string;

  @IsDateString()
  updatedAt: string;

  @IsOptional()
  @IsNumber()
  weekId?: number; // weekId từ bảng assignments

  // Thông tin nộp bài (dành cho học sinh đã đăng ký)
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

  @IsOptional()
  @IsNumber()
  weekId?: number; // weekId từ bảng course_quizzes

  @IsEnum(['draft', 'published'])
  status: string;

  @IsDateString()
  createdAt: string;

  @IsDateString()
  updatedAt: string;

  // Thông tin lượt làm bài (dành cho học sinh đã đăng ký)
  attempts?: {
    attemptId: number;
    score?: number;
    timeTakenMinutes?: number;
    status: AttemptStatus;
    startedAt: string;
    completedAt?: string;
  }[];

  // Số lượng câu hỏi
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
