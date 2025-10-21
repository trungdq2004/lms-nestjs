import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, Like } from 'typeorm';
import { Course, CourseStatus } from './entities/course.entity';
import { Enrollment } from './entities/enrollment.entity';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { CourseQueryDto } from './dto/course-query.dto';
import { UserRole } from '../../common/enums/roles.enum';
import type { AuthUser } from '../auth/interfaces/user.interface';
import {
  CourseDetailDto,
  LessonWithProgressDto,
  AssignmentWithSubmissionDto,
  QuizWithAttemptDto,
  CourseProgressDto,
  ProgressStatus,
  SubmissionStatus,
  AttemptStatus,
} from './dto/course-detail.dto';
import {
  Lesson,
  LessonAttachment,
  LessonProgress,
  Assignment,
  Submission,
  Quiz,
  QuizAttempt,
  QuizQuestion,
} from './entities/course-detail.entities';

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@Injectable()
export class CoursesService {
  constructor(
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    @InjectRepository(Lesson)
    private readonly lessonRepository: Repository<Lesson>,
    @InjectRepository(LessonAttachment)
    private readonly lessonAttachmentRepository: Repository<LessonAttachment>,
    @InjectRepository(LessonProgress)
    private readonly lessonProgressRepository: Repository<LessonProgress>,
    @InjectRepository(Assignment)
    private readonly assignmentRepository: Repository<Assignment>,
    @InjectRepository(Submission)
    private readonly submissionRepository: Repository<Submission>,
    @InjectRepository(Quiz)
    private readonly quizRepository: Repository<Quiz>,
    @InjectRepository(QuizAttempt)
    private readonly quizAttemptRepository: Repository<QuizAttempt>,
    @InjectRepository(QuizQuestion)
    private readonly quizQuestionRepository: Repository<QuizQuestion>,
  ) {}

  async findAll(query: CourseQueryDto): Promise<PaginatedResult<Course>> {
    const { q, page = 1, limit = 10 } = query;
    const skip = (page - 1) * limit;

    const whereCondition: Record<string, any> = {};
    if (q) {
      whereCondition.title = Like(`%${q}%`);
    }

    const [items, total] = await this.courseRepository.findAndCount({
      where: whereCondition,
      relations: ['teacher', 'category'],
      order: { courseId: 'DESC' },
      skip,
      take: limit,
    });

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: number, user: AuthUser): Promise<Course> {
    const course = await this.courseRepository.findOne({
      where: { courseId: id },
      relations: ['teacher', 'category'],
    });

    if (!course) {
      throw new NotFoundException(`Khóa học với ID ${id} không tồn tại`);
    }

    // Kiểm tra quyền truy cập
    await this.checkCourseAccess(course, user);

    return course;
  }

  private async checkCourseAccess(
    course: Course,
    user: AuthUser,
  ): Promise<void> {
    // Admin có thể truy cập tất cả courses
    if (user.role === UserRole.ADMIN) {
      return;
    }

    // Teacher chỉ có thể truy cập courses của mình
    if (user.role === UserRole.TEACHER) {
      if (course.teacherId !== user.userId) {
        throw new NotFoundException(
          `Khóa học với ID ${course.courseId} không tồn tại`,
        );
      }
      return;
    }

    // Student chỉ có thể truy cập courses đã enroll và đã published
    if (user.role === UserRole.STUDENT) {
      if (course.status !== CourseStatus.PUBLISHED) {
        throw new NotFoundException(
          `Khóa học với ID ${course.courseId} không tồn tại`,
        );
      }

      // Kiểm tra enrollment
      const enrollment = await this.enrollmentRepository.findOne({
        where: {
          userId: user.userId,
          courseId: course.courseId,
        },
      });

      if (!enrollment) {
        throw new NotFoundException(
          `Khóa học với ID ${course.courseId} không tồn tại`,
        );
      }
      return;
    }

    // Nếu không có role hợp lệ
    throw new NotFoundException(
      `Khóa học với ID ${course.courseId} không tồn tại`,
    );
  }

  async create(createCourseDto: CreateCourseDto): Promise<Course> {
    // Tự động gán năm học hiện tại nếu chưa có
    if (!createCourseDto.academicYear) {
      createCourseDto.academicYear = this.getCurrentAcademicYear();
    }

    const course = this.courseRepository.create(createCourseDto);
    return this.courseRepository.save(course);
  }

  private getCurrentAcademicYear(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1; // 0-based month

    // Nếu từ tháng 9 trở đi, năm học bắt đầu từ năm hiện tại
    // Nếu từ tháng 1-8, năm học bắt đầu từ năm trước
    if (month >= 9) {
      return `${year}-${year + 1}`;
    } else {
      return `${year - 1}-${year}`;
    }
  }

  async update(
    id: number,
    updateCourseDto: UpdateCourseDto,
    user: AuthUser,
  ): Promise<Course> {
    const course = await this.findOne(id, user);

    // Chỉ teacher của course hoặc admin mới có thể update
    if (user.role !== UserRole.ADMIN && course.teacherId !== user.userId) {
      throw new NotFoundException(`Khóa học với ID ${id} không tồn tại`);
    }

    Object.assign(course, updateCourseDto);

    // Nếu chuyển sang trạng thái published và chưa có publishedAt, set thời gian hiện tại
    if (
      updateCourseDto.status === CourseStatus.PUBLISHED &&
      !course.publishedAt
    ) {
      course.publishedAt = new Date();
    }

    return this.courseRepository.save(course);
  }

  async remove(id: number, user: AuthUser): Promise<void> {
    const course = await this.findOne(id, user);

    // Chỉ teacher của course hoặc admin mới có thể xóa
    if (user.role !== UserRole.ADMIN && course.teacherId !== user.userId) {
      throw new NotFoundException(`Khóa học với ID ${id} không tồn tại`);
    }

    await this.courseRepository.remove(course);
  }

  async findMyCourses(
    userId: number,
    userRole: UserRole,
    academicYear?: string,
  ): Promise<Course[]> {
    console.log(
      'findMyCourses called with userId:',
      userId,
      'role:',
      userRole,
      'academicYear:',
      academicYear,
    );
    const targetAcademicYear = academicYear || this.getCurrentAcademicYear();

    if (userRole === UserRole.TEACHER) {
      // Đối với teacher: tìm courses mà teacher đang dạy trong năm học hiện tại
      const courses = await this.courseRepository.find({
        select: [
          'courseId',
          'title',
          'thumbnailUrl',
          'status',
          'enrollmentCount',
          'createdAt',
          'updatedAt',
          'publishedAt',
          'academicYear',
        ],
        where: {
          teacherId: userId,
          academicYear: targetAcademicYear,
        },
        order: { courseId: 'DESC' },
      });

      console.log(
        'Found teacher courses for academic year',
        targetAcademicYear,
        ':',
        courses,
      );
      return courses;
    } else {
      // Đối với student: tìm courses mà student đã enroll
      const enrollments = await this.enrollmentRepository.find({
        select: ['courseId'],
        where: { userId },
      });

      console.log('Found enrollments:', enrollments);

      const courseIds = enrollments.map((e) => e.courseId);
      if (courseIds.length === 0) {
        console.log('No enrollments found, returning empty array');
        return [];
      }

      console.log('Course IDs:', courseIds);

      const courses = await this.courseRepository.find({
        select: [
          'courseId',
          'title',
          'thumbnailUrl',
          'status',
          'enrollmentCount',
          'createdAt',
          'updatedAt',
          'publishedAt',
          'academicYear',
        ],
        where: {
          courseId: In(courseIds),
          status: CourseStatus.PUBLISHED, // Chỉ trả về khóa học đã publish
          academicYear: targetAcademicYear, // Chỉ trả về courses của năm học hiện tại
        },
        order: { courseId: 'DESC' },
      });

      console.log(
        'Found student courses for academic year',
        targetAcademicYear,
        ':',
        courses,
      );
      return courses;
    }
  }

  // Course Detail Methods
  async getCourseDetail(
    courseId: number,
    user: AuthUser,
  ): Promise<CourseDetailDto> {
    const course = await this.findOne(courseId, user);

    // Get enrollment info for students
    let enrollment: Enrollment | null = null;
    if (user.role === UserRole.STUDENT) {
      enrollment = await this.enrollmentRepository.findOne({
        where: {
          userId: user.userId,
          courseId: courseId,
        },
      });
    }

    return {
      courseId: course.courseId,
      title: course.title,
      description: undefined, // Course entity doesn't have description field
      thumbnailUrl: course.thumbnailUrl,
      status: course.status,
      enrollmentCount: course.enrollmentCount,
      academicYear: course.academicYear,
      createdAt: course.createdAt.toISOString(),
      updatedAt: course.updatedAt.toISOString(),
      publishedAt: course.publishedAt?.toISOString(),
      teacher: course.teacher
        ? {
            userId: course.teacher.userId,
            firstName: course.teacher.firstName,
            lastName: course.teacher.lastName,
            email: course.teacher.email,
          }
        : undefined,
      category: course.category
        ? {
            categoryId: course.category.categoryId,
            name: course.category.name,
            slug: course.category.slug,
          }
        : undefined,
      enrollment: enrollment
        ? {
            enrollmentId: enrollment.enrollmentId,
            status: enrollment.status,
            progressPercentage: enrollment.progressPercentage,
            enrolledAt: enrollment.enrolledAt.toISOString(),
            completedAt: enrollment.completedAt?.toISOString(),
            lastAccessed: enrollment.lastAccessed?.toISOString(),
          }
        : undefined,
    };
  }

  async getCourseLessons(
    courseId: number,
    user: AuthUser,
  ): Promise<LessonWithProgressDto[]> {
    try {
      // Verify access
      await this.findOne(courseId, user);

      const lessons = await this.lessonRepository.find({
        where: { courseId },
        relations: ['attachments'],
        order: { orderIndex: 'ASC' },
      });

      // Get progress for students
      let enrollmentId: number | undefined = undefined;
      if (user.role === UserRole.STUDENT) {
        const enrollment = await this.enrollmentRepository.findOne({
          where: { userId: user.userId, courseId },
        });
        enrollmentId = enrollment?.enrollmentId;
      }

      const lessonsWithProgress: LessonWithProgressDto[] = [];

      for (const lesson of lessons) {
        let progress:
          | {
              progressId: number;
              status: ProgressStatus;
              watchedDuration: number;
              totalDuration: number;
              startedAt?: string;
              completedAt?: string;
              lastAccessed?: string;
            }
          | undefined = undefined;

        if (enrollmentId) {
          const lessonProgress = await this.lessonProgressRepository.findOne({
            where: {
              enrollmentId,
              lessonId: lesson.lessonId,
            },
          });

          if (lessonProgress) {
            progress = {
              progressId: lessonProgress.progressId,
              status: lessonProgress.status as ProgressStatus,
              watchedDuration: lessonProgress.watchedDuration,
              totalDuration: lessonProgress.totalDuration,
              startedAt: lessonProgress.startedAt?.toISOString(),
              completedAt: lessonProgress.completedAt?.toISOString(),
              lastAccessed: lessonProgress.lastAccessed?.toISOString(),
            };
          }
        }

        lessonsWithProgress.push({
          lessonId: lesson.lessonId,
          title: lesson.title,
          content: lesson.content,
          videoUrl: lesson.videoUrl,
          orderIndex: lesson.orderIndex,
          status: lesson.status,
          createdAt: lesson.createdAt.toISOString(),
          updatedAt: lesson.updatedAt.toISOString(),
          progress,
          attachments: lesson.attachments?.map((att) => ({
            attachmentId: att.attachmentId,
            filename: att.filename,
            fileUrl: att.fileUrl,
            fileType: att.fileType || '',
            fileSize: att.fileSize || 0,
            uploadedAt: att.uploadedAt.toISOString(),
          })),
        });
      }

      return lessonsWithProgress;
    } catch (error) {
      // If table doesn't exist, return empty array
      if (
        error instanceof Error &&
        error.message?.includes('relation "lessons" does not exist')
      ) {
        console.log('Lessons table does not exist, returning empty array');
        return [];
      }
      throw error;
    }
  }

  async getCourseAssignments(
    courseId: number,
    user: AuthUser,
  ): Promise<AssignmentWithSubmissionDto[]> {
    try {
      // Verify access
      await this.findOne(courseId, user);

      const assignments = await this.assignmentRepository.find({
        where: { courseId },
        order: { createdAt: 'DESC' },
      });

      const assignmentsWithSubmission: AssignmentWithSubmissionDto[] = [];

      for (const assignment of assignments) {
        let submission:
          | {
              submissionId: number;
              attachmentUrl?: string;
              score?: number;
              feedback?: string;
              status: SubmissionStatus;
              submittedAt: string;
              gradedAt?: string;
            }
          | undefined = undefined;

        if (user.role === UserRole.STUDENT) {
          const studentSubmission = await this.submissionRepository.findOne({
            where: {
              assignmentId: assignment.assignmentId,
              userId: user.userId,
            },
          });

          if (studentSubmission) {
            submission = {
              submissionId: studentSubmission.submissionId,
              attachmentUrl: studentSubmission.attachmentUrl,
              score: studentSubmission.score,
              feedback: studentSubmission.feedback,
              status: studentSubmission.status as SubmissionStatus,
              submittedAt: studentSubmission.submittedAt.toISOString(),
              gradedAt: studentSubmission.gradedAt?.toISOString(),
            };
          }
        }

        assignmentsWithSubmission.push({
          assignmentId: assignment.assignmentId,
          title: assignment.title,
          description: assignment.description,
          maxScore: assignment.maxScore,
          dueDate: assignment.dueDate?.toISOString(),
          status: assignment.status,
          createdAt: assignment.createdAt.toISOString(),
          updatedAt: assignment.updatedAt.toISOString(),
          submission,
        });
      }

      return assignmentsWithSubmission;
    } catch (error) {
      // If table doesn't exist, return empty array
      if (
        error instanceof Error &&
        error.message?.includes('relation "assignments" does not exist')
      ) {
        console.log('Assignments table does not exist, returning empty array');
        return [];
      }
      throw error;
    }
  }

  async getCourseQuizzes(
    courseId: number,
    user: AuthUser,
  ): Promise<QuizWithAttemptDto[]> {
    try {
      // Verify access
      await this.findOne(courseId, user);

      const quizzes = await this.quizRepository.find({
        where: { courseId },
        relations: ['questions'],
        order: { createdAt: 'DESC' },
      });

      const quizzesWithAttempts: QuizWithAttemptDto[] = [];

      for (const quiz of quizzes) {
        let attempts: {
          attemptId: number;
          score?: number;
          timeTakenMinutes?: number;
          status: AttemptStatus;
          startedAt: string;
          completedAt?: string;
        }[] = [];

        if (user.role === UserRole.STUDENT) {
          const studentAttempts = await this.quizAttemptRepository.find({
            where: {
              quizId: quiz.quizId,
              userId: user.userId,
            },
            order: { startedAt: 'DESC' },
          });

          attempts = studentAttempts.map((attempt) => ({
            attemptId: attempt.attemptId,
            score: attempt.score,
            timeTakenMinutes: attempt.timeTakenMinutes,
            status: attempt.status as AttemptStatus,
            startedAt: attempt.startedAt.toISOString(),
            completedAt: attempt.completedAt?.toISOString(),
          }));
        }

        quizzesWithAttempts.push({
          quizId: quiz.quizId,
          title: quiz.title,
          description: quiz.description,
          timeLimitMinutes: quiz.timeLimitMinutes,
          maxAttempts: quiz.maxAttempts,
          passingScore: quiz.passingScore,
          status: quiz.status,
          createdAt: quiz.createdAt.toISOString(),
          updatedAt: quiz.updatedAt.toISOString(),
          attempts,
          questionCount: quiz.questions?.length || 0,
        });
      }

      return quizzesWithAttempts;
    } catch (error) {
      // If table doesn't exist, return empty array
      if (
        error instanceof Error &&
        error.message?.includes('relation "quizzes" does not exist')
      ) {
        console.log('Quizzes table does not exist, returning empty array');
        return [];
      }
      throw error;
    }
  }

  async getCourseProgress(
    courseId: number,
    user: AuthUser,
  ): Promise<CourseProgressDto> {
    // Verify access
    await this.findOne(courseId, user);

    if (user.role !== UserRole.STUDENT) {
      throw new NotFoundException('Progress only available for students');
    }

    const enrollment = await this.enrollmentRepository.findOne({
      where: { userId: user.userId, courseId },
    });

    if (!enrollment) {
      throw new NotFoundException('Not enrolled in this course');
    }

    // Get lesson progress
    const totalLessons = await this.lessonRepository.count({
      where: { courseId, status: 'published' },
    });

    const completedLessons = await this.lessonProgressRepository.count({
      where: {
        enrollmentId: enrollment.enrollmentId,
        status: 'completed',
      },
    });

    // Get assignment progress
    const totalAssignments = await this.assignmentRepository.count({
      where: { courseId, status: 'published' },
    });

    const submittedAssignments = await this.submissionRepository
      .createQueryBuilder('s')
      .innerJoin('s.assignment', 'a')
      .where('a.courseId = :courseId', { courseId })
      .andWhere('s.userId = :userId', { userId: user.userId })
      .getCount();

    // Get quiz progress
    const totalQuizzes = await this.quizRepository.count({
      where: { courseId, status: 'published' },
    });

    const completedQuizzes = await this.quizAttemptRepository
      .createQueryBuilder('qa')
      .innerJoin('qa.quiz', 'q')
      .where('q.courseId = :courseId', { courseId })
      .andWhere('qa.userId = :userId', { userId: user.userId })
      .andWhere('qa.status = :status', { status: 'completed' })
      .getCount();

    // Calculate average score
    const submissionsWithScore: { averageScore: string } | undefined =
      await this.submissionRepository
        .createQueryBuilder('s')
        .innerJoin('s.assignment', 'a')
        .where('a.courseId = :courseId', { courseId })
        .andWhere('s.userId = :userId', { userId: user.userId })
        .andWhere('s.score IS NOT NULL')
        .select('AVG(s.score)', 'averageScore')
        .getRawOne();

    const averageScore = submissionsWithScore?.averageScore
      ? parseFloat(submissionsWithScore.averageScore)
      : undefined;

    return {
      totalLessons,
      completedLessons,
      totalAssignments,
      submittedAssignments,
      totalQuizzes,
      completedQuizzes,
      overallProgress: enrollment.progressPercentage,
      averageScore,
      lastAccessed: enrollment.lastAccessed?.toISOString(),
    };
  }

  // Manager-specific methods
  async findAllForManager(user: AuthUser) {
    try {
      if (user.role !== UserRole.MANAGER && user.role !== UserRole.ADMIN) {
        throw new NotFoundException('Không có quyền truy cập');
      }

      const courses = await this.courseRepository.find({
        relations: ['teacher', 'category'],
        order: { createdAt: 'DESC' },
      });

      // Transform data to match frontend expectations
      return courses.map((course) => ({
        courseId: course.courseId,
        title: course.title,
        teacherName: course.teacher
          ? `${course.teacher.firstName} ${course.teacher.lastName}`
          : 'Chưa gán',
        category: course.category?.name || 'Chưa phân loại',
        status: course.status,
        createdAt: course.createdAt,
        submittedAt: course.createdAt, // Using createdAt as submittedAt for now
      }));
    } catch (error) {
      console.error('Error in findAllForManager:', error);
      throw error;
    }
  }

  async approveCourse(id: number, user: AuthUser) {
    if (user.role !== UserRole.MANAGER && user.role !== UserRole.ADMIN) {
      throw new NotFoundException('Không có quyền phê duyệt khóa học');
    }

    const course = await this.courseRepository.findOne({
      where: { courseId: id },
    });

    if (!course) {
      throw new NotFoundException(`Khóa học với ID ${id} không tồn tại`);
    }

    // Cập nhật trạng thái thành PUBLISHED
    course.status = CourseStatus.PUBLISHED;
    course.publishedAt = new Date();

    return this.courseRepository.save(course);
  }

  async rejectCourse(id: number, user: AuthUser) {
    if (user.role !== UserRole.MANAGER && user.role !== UserRole.ADMIN) {
      throw new NotFoundException('Không có quyền từ chối khóa học');
    }

    const course = await this.courseRepository.findOne({
      where: { courseId: id },
    });

    if (!course) {
      throw new NotFoundException(`Khóa học với ID ${id} không tồn tại`);
    }

    // Cập nhật trạng thái thành CLOSED
    course.status = CourseStatus.CLOSED;

    return this.courseRepository.save(course);
  }

  async getManagerCourseStats(user: AuthUser) {
    if (user.role !== UserRole.MANAGER && user.role !== UserRole.ADMIN) {
      throw new NotFoundException('Không có quyền truy cập');
    }

    const totalCourses = await this.courseRepository.count();
    const publishedCourses = await this.courseRepository.count({
      where: { status: CourseStatus.PUBLISHED },
    });
    const draftCourses = await this.courseRepository.count({
      where: { status: CourseStatus.DRAFT },
    });
    const closedCourses = await this.courseRepository.count({
      where: { status: CourseStatus.CLOSED },
    });

    // Thống kê theo category
    const categoryStats = await this.courseRepository
      .createQueryBuilder('course')
      .leftJoin('course.category', 'category')
      .select('category.name', 'categoryName')
      .addSelect('COUNT(*)', 'count')
      .groupBy('category.categoryId')
      .addGroupBy('category.name')
      .getRawMany();

    // Thống kê theo tháng (6 tháng gần nhất)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyStats = await this.courseRepository
      .createQueryBuilder('course')
      .select("DATE_TRUNC('month', course.createdAt)", 'month')
      .addSelect('COUNT(*)', 'count')
      .where('course.createdAt >= :sixMonthsAgo', { sixMonthsAgo })
      .groupBy("DATE_TRUNC('month', course.createdAt)")
      .orderBy('month', 'ASC')
      .getRawMany();

    return {
      totalCourses,
      publishedCourses,
      draftCourses,
      closedCourses,
      categoryStats,
      monthlyStats,
    };
  }
}
