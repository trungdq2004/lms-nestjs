import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, Like } from 'typeorm';
import { generateSlug, generateUniqueSlug } from '../../common/utils/slug.util';
import { Course, CourseStatus } from './entities/course.entity';
import { CourseTeacher } from './entities/course-teacher.entity';
import { Enrollment } from './entities/enrollment.entity';
import { CreateCourseDto, TeacherAssignmentDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { CourseQueryDto } from './dto/course-query.dto';
import {
  CreateLessonDto,
  UpdateLessonDto,
  CreateAttachmentDto,
} from './dto/lesson.dto';
import { CreateAssignmentDto, UpdateAssignmentDto } from './dto/assignment.dto';
import { CreateQuizDto } from './dto/quiz.dto';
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
import { CourseQuiz } from './entities/course-quiz.entity';
import { CourseWeek } from './entities/course-week.entity';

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
    @InjectRepository(CourseTeacher)
    private readonly courseTeacherRepository: Repository<CourseTeacher>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    @InjectRepository(CourseWeek)
    private readonly courseWeekRepository: Repository<CourseWeek>,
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
    @InjectRepository(CourseQuiz)
    private readonly courseQuizRepository: Repository<CourseQuiz>,
  ) {}

  async findAll(query: CourseQueryDto): Promise<PaginatedResult<any>> {
    const { q, page = 1, limit = 10 } = query;
    const skip = (page - 1) * limit;

    const whereCondition: Record<string, any> = {};
    if (q) {
      whereCondition.title = Like(`%${q}%`);
    }

    const [courses, total] = await this.courseRepository.findAndCount({
      where: whereCondition,
      relations: ['courseTeachers', 'courseTeachers.teacher'],
      order: { courseId: 'DESC' },
      skip,
      take: limit,
    });

    // Chuyển đổi khóa học để bao gồm danh sách giáo viên và số lượng đăng ký
    const items = await Promise.all(
      courses.map(async (course) => {
        // Lấy số lượng đăng ký
        const enrollmentCount = await this.enrollmentRepository.count({
          where: { courseId: course.courseId },
        });

        // Chuyển đổi courseTeachers thành mảng teachers
        const teachers =
          course.courseTeachers?.map((ct) => ({
            userId: ct.teacher.userId,
            firstName: ct.teacher.firstName,
            lastName: ct.teacher.lastName,
            email: ct.teacher.email,
            isPrimary: ct.isPrimary,
            assignedAt: ct.assignedAt.toISOString(),
          })) || [];

        // Tìm giáo viên chính
        const primaryTeacher = teachers.find((t) => t.isPrimary);

        return {
          courseId: course.courseId,
          title: course.title,
          slug: course.slug,
          thumbnailUrl: course.thumbnailUrl,
          status: course.status,
          enrollmentCount,
          createdAt: course.createdAt.toISOString(),
          updatedAt: course.updatedAt.toISOString(),
          publishedAt: course.publishedAt?.toISOString(),
          teachers,
          primaryTeacher,
        };
      }),
    );

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getTeacherQuizzes(user: AuthUser): Promise<Quiz[]> {
    // Admin: trả tất cả quizzes
    if (user.role === UserRole.ADMIN) {
      return this.quizRepository.find({ order: { createdAt: 'DESC' } });
    }

    // Teacher: lấy tất cả quizzes thuộc các khóa học mà teacher này được phân công
    if (user.role === UserRole.TEACHER) {
      // Chỉ lấy quiz do giáo viên tạo hoặc thuộc các khóa giáo viên đó dạy
      const teacherId = user.userId;
      const quizzes = await this.quizRepository
        .createQueryBuilder('q')
        .where('q.createdBy = :teacherId', { teacherId })
        .orWhere((qb) => {
          const subQ = qb
            .subQuery()
            .select('1')
            .from(CourseQuiz, 'cq')
            .innerJoin('cq.course', 'c')
            .innerJoin('c.courseTeachers', 'ct')
            .where('cq.quizId = q.quizId')
            .andWhere('ct.teacherId = :teacherId');
          return `EXISTS (${subQ.getQuery()})`;
        })
        .setParameter('teacherId', teacherId)
        .orderBy('q.createdAt', 'DESC')
        .getMany();

      // Lấy tiêu đề khóa học gắn với mỗi quiz
      const quizIds = quizzes.map((q) => q.quizId);
      const quizIdToCourseTitles = new Map<number, string[]>();
      if (quizIds.length > 0) {
        // Lấy tất cả course_quizzes với relation course để lấy course title
        const links = await this.courseQuizRepository.find({
          where: { quizId: In(quizIds) },
          relations: ['course'],
        });

        // Map kết quả: quizId -> [courseTitles]
        links.forEach((link) => {
          if (link.course) {
            const arr = quizIdToCourseTitles.get(link.quizId) ?? [];
            if (!arr.includes(link.course.title)) {
              arr.push(link.course.title);
            }
            quizIdToCourseTitles.set(link.quizId, arr);
          }
        });
      }

      const result = quizzes.map((q) => ({
        ...q,
        canEdit: user.role === UserRole.ADMIN || q.createdBy === user.userId,
        canDelete: user.role === UserRole.ADMIN || q.createdBy === user.userId,
        courseTitles: quizIdToCourseTitles.get(q.quizId) ?? [],
      }));
      return result as unknown as Quiz[];
    }

    return [];
  }

  async findOne(id: number, user: AuthUser): Promise<Course> {
    const course = await this.courseRepository.findOne({
      where: { courseId: id },
      relations: ['courseTeachers', 'courseTeachers.teacher'],
    });

    if (!course) {
      throw new NotFoundException(`Khóa học với ID ${id} không tồn tại`);
    }

    // Kiểm tra quyền truy cập
    await this.checkCourseAccess(course, user);

    return course;
  }

  async findOneBySlug(slug: string, user: AuthUser): Promise<Course> {
    const course = await this.courseRepository.findOne({
      where: { slug },
      relations: ['courseTeachers', 'courseTeachers.teacher'],
    });

    if (!course) {
      throw new NotFoundException(`Khóa học với slug "${slug}" không tồn tại`);
    }

    // Kiểm tra quyền truy cập
    await this.checkCourseAccess(course, user);

    return course;
  }

  /**
   * Helper method để resolve course ID từ numeric ID hoặc slug
   */
  private async resolveCourseId(
    idOrSlug: string | number,
    user: AuthUser,
  ): Promise<number> {
    if (typeof idOrSlug === 'number') {
      return idOrSlug;
    }

    const numericId = parseInt(idOrSlug, 10);
    if (!isNaN(numericId) && numericId.toString() === idOrSlug) {
      return numericId;
    }

    // Đây là slug, tìm course
    const course = await this.findOneBySlug(idOrSlug, user);
    return course.courseId;
  }

  async getQuizById(quizId: number, user: AuthUser): Promise<Quiz> {
    const quiz = await this.quizRepository.findOne({
      where: { quizId },
      relations: ['questions'],
    });
    if (!quiz) {
      throw new NotFoundException('Quiz không tồn tại');
    }

    if (user.role === UserRole.ADMIN) {
      return quiz;
    }

    if (user.role !== UserRole.TEACHER) {
      throw new ForbiddenException('Bạn không có quyền truy cập quiz này');
    }

    // Giáo viên chỉ được xem quiz nếu quiz đó standalone
    // hoặc thuộc các khóa học mà giáo viên đang được gán
    const link = await this.courseQuizRepository.findOne({ where: { quizId } });
    if (!link) {
      return quiz; // standalone
    }

    const canAccess = await this.courseRepository
      .createQueryBuilder('c')
      .innerJoin('c.courseTeachers', 'ct')
      .where('ct.teacherId = :tid', { tid: user.userId })
      .andWhere('c.courseId = :cid', { cid: link.courseId })
      .getExists();

    if (!canAccess) {
      throw new ForbiddenException('Bạn không có quyền truy cập quiz này');
    }

    return quiz;
  }

  async getQuizBySlug(slug: string, user: AuthUser): Promise<Quiz> {
    const quiz = await this.quizRepository.findOne({
      where: { slug },
      relations: ['questions'],
    });
    if (!quiz) {
      throw new NotFoundException(`Quiz với slug "${slug}" không tồn tại`);
    }

    if (user.role === UserRole.ADMIN) {
      return quiz;
    }

    if (user.role !== UserRole.TEACHER) {
      throw new ForbiddenException('Bạn không có quyền truy cập quiz này');
    }

    // Giáo viên chỉ được xem quiz nếu quiz đó standalone
    // hoặc thuộc các khóa học mà giáo viên đang được gán
    const link = await this.courseQuizRepository.findOne({
      where: { quizId: quiz.quizId },
    });
    if (!link) {
      return quiz; // standalone
    }

    const canAccess = await this.courseRepository
      .createQueryBuilder('c')
      .innerJoin('c.courseTeachers', 'ct')
      .where('ct.teacherId = :tid', { tid: user.userId })
      .andWhere('c.courseId = :cid', { cid: link.courseId })
      .getExists();

    if (!canAccess) {
      throw new ForbiddenException('Bạn không có quyền truy cập quiz này');
    }

    return quiz;
  }

  async deleteQuiz(quizId: number, user: AuthUser): Promise<void> {
    const quiz = await this.quizRepository.findOne({
      where: { quizId },
    });
    if (!quiz) {
      throw new NotFoundException('Quiz không tồn tại');
    }

    if (user.role !== UserRole.ADMIN) {
      if (user.role !== UserRole.TEACHER) {
        throw new ForbiddenException('Bạn không có quyền xóa quiz');
      }

      const attemptCount = await this.quizAttemptRepository.count({
        where: { quizId },
      });
      if (attemptCount > 0) {
        throw new ConflictException('Quiz đã có lượt làm, không thể xóa');
      }

      const links = await this.courseQuizRepository.find({
        where: { quizId },
      });
      if (links.length > 0) {
        const teacherCourseIds = new Set<number>();
        const rows = await this.courseRepository
          .createQueryBuilder('c')
          .innerJoin('c.courseTeachers', 'ct')
          .where('ct.teacherId = :tid', { tid: user.userId })
          .select(['c.courseId'])
          .getMany();
        for (const c of rows)
          teacherCourseIds.add((c as unknown as { courseId: number }).courseId);

        const allLinksInTeacherCourses = links.every((l) =>
          teacherCourseIds.has(l.courseId),
        );
        if (!allLinksInTeacherCourses) {
          throw new ForbiddenException(
            'Quiz đang thuộc khóa học ngoài phạm vi của bạn',
          );
        }
      }
    }

    // Xóa liên kết trước, sau đó xóa quiz
    await this.courseQuizRepository.delete({ quizId });
    await this.quizRepository.delete({ quizId });
  }

  private async checkCourseAccess(
    course: Course,
    user: AuthUser,
  ): Promise<void> {
    // Admin có thể truy cập tất cả khóa học
    if (user.role === UserRole.ADMIN) {
      return;
    }

    // Teacher chỉ có thể truy cập khóa học của mình
    if (user.role === UserRole.TEACHER) {
      const isTeacherOfCourse = course.courseTeachers?.some(
        (ct) => ct.teacherId === user.userId,
      );
      if (!isTeacherOfCourse) {
        throw new NotFoundException(
          `Khóa học với ID ${course.courseId} không tồn tại`,
        );
      }
      return;
    }

    // Student chỉ có thể truy cập khóa học đã đăng ký và đã xuất bản
    if (user.role === UserRole.STUDENT) {
      if (course.status !== CourseStatus.PUBLISHED) {
        throw new NotFoundException(
          `Khóa học với ID ${course.courseId} không tồn tại`,
        );
      }

      // Kiểm tra đăng ký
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

    // Generate slug từ title
    const baseSlug = generateSlug(createCourseDto.title);
    const slug = await generateUniqueSlug(baseSlug, async (s) => {
      const existing = await this.courseRepository.findOne({
        where: { slug: s },
      });
      return !!existing;
    });

    // Tách teachers ra khỏi DTO để tạo course trước
    const { teachers, ...courseData } = createCourseDto;

    const course = this.courseRepository.create({
      ...courseData,
      slug,
    });
    const savedCourse = await this.courseRepository.save(course);

    // Thêm giáo viên nếu có
    if (teachers && teachers.length > 0) {
      await this.assignTeachersToCourse(savedCourse.courseId, teachers);
    }

    // Load lại course với teachers
    return this.findOne(savedCourse.courseId, {
      userId: 0,
      role: UserRole.ADMIN,
    } as AuthUser);
  }

  private async assignTeachersToCourse(
    courseId: number,
    teachers: TeacherAssignmentDto[],
  ): Promise<void> {
    // Thêm giáo viên mới
    const courseTeachers = teachers.map((teacher) =>
      this.courseTeacherRepository.create({
        courseId,
        teacherId: teacher.teacherId,
        isPrimary: teacher.isPrimary || false,
      }),
    );

    await this.courseTeacherRepository.save(courseTeachers);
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
    const isTeacherOfCourse = course.courseTeachers?.some(
      (ct) => ct.teacherId === user.userId,
    );
    if (user.role !== UserRole.ADMIN && !isTeacherOfCourse) {
      throw new NotFoundException(`Khóa học với ID ${id} không tồn tại`);
    }

    // Tách teachers ra khỏi DTO để cập nhật course trước
    const { teachers, ...courseData } = updateCourseDto;

    // Nếu title thay đổi, generate slug mới
    if (updateCourseDto.title && updateCourseDto.title !== course.title) {
      const baseSlug = generateSlug(updateCourseDto.title);
      const newSlug = await generateUniqueSlug(baseSlug, async (s) => {
        const existing = await this.courseRepository.findOne({
          where: { slug: s },
        });
        return !!existing && existing.courseId !== course.courseId;
      });
      Object.assign(course, { ...courseData, slug: newSlug });
    } else {
      Object.assign(course, courseData);
    }

    // Nếu chuyển sang trạng thái published và chưa có publishedAt, set thời gian hiện tại
    if (
      updateCourseDto.status === CourseStatus.PUBLISHED &&
      !course.publishedAt
    ) {
      course.publishedAt = new Date();
    }

    await this.courseRepository.save(course);

    // Cập nhật teachers nếu có
    if (teachers !== undefined) {
      await this.assignTeachersToCourse(id, teachers);
    }

    // Load lại course với teachers
    return this.findOne(id, user);
  }

  async remove(id: number, user: AuthUser): Promise<void> {
    const course = await this.findOne(id, user);

    // Chỉ teacher của course hoặc admin mới có thể xóa
    const isTeacherOfCourse = course.courseTeachers?.some(
      (ct) => ct.teacherId === user.userId,
    );
    if (user.role !== UserRole.ADMIN && !isTeacherOfCourse) {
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
      const courseTeachers = await this.courseTeacherRepository.find({
        where: { teacherId: userId },
        relations: ['course'],
      });

      const courses = courseTeachers
        .map((ct) => ct.course)
        .filter((course) => course.academicYear === targetAcademicYear)
        .sort((a, b) => b.courseId - a.courseId);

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
          'slug',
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

  // Methods chi tiết khóa học
  async getCourseDetail(
    courseIdOrSlug: number | string,
    user: AuthUser,
  ): Promise<CourseDetailDto> {
    const courseId = await this.resolveCourseId(courseIdOrSlug, user);
    const course = await this.findOne(courseId, user);

    // Lấy thông tin đăng ký cho học sinh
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
      slug: course.slug,
      description: undefined, // Entity Course không có trường description
      thumbnailUrl: course.thumbnailUrl,
      status: course.status,
      enrollmentCount: course.enrollmentCount,
      academicYear: course.academicYear,
      createdAt: course.createdAt.toISOString(),
      updatedAt: course.updatedAt.toISOString(),
      publishedAt: course.publishedAt?.toISOString(),
      teachers: course.courseTeachers?.map((ct) => ({
        userId: ct.teacher.userId,
        firstName: ct.teacher.firstName,
        lastName: ct.teacher.lastName,
        email: ct.teacher.email,
        isPrimary: ct.isPrimary,
        assignedAt: ct.assignedAt.toISOString(),
      })),
      primaryTeacher: course.courseTeachers?.find((ct) => ct.isPrimary)?.teacher
        ? {
            userId: course.courseTeachers.find((ct) => ct.isPrimary)!.teacher
              .userId,
            firstName: course.courseTeachers.find((ct) => ct.isPrimary)!.teacher
              .firstName,
            lastName: course.courseTeachers.find((ct) => ct.isPrimary)!.teacher
              .lastName,
            email: course.courseTeachers.find((ct) => ct.isPrimary)!.teacher
              .email,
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
      // Xác minh quyền truy cập
      await this.findOne(courseId, user);

      let lessons = await this.lessonRepository.find({
        where: { courseId },
        relations: ['attachments', 'week'],
        order: { orderIndex: 'ASC' },
      });

      // Với học sinh: chỉ hiển thị các bài học publish, không ẩn, trong khung giờ; và tuần cũng phải hiển thị
      if (user.role === UserRole.STUDENT) {
        const now = new Date();
        lessons = lessons.filter((lesson) => {
          if (lesson.status !== 'published') return false;
          if (lesson.visibleFrom && lesson.visibleFrom > now) return false;
          if (lesson.visibleTo && lesson.visibleTo < now) return false;
          const w: CourseWeek | undefined = lesson.week ?? undefined;
          if (w) {
            if (w.isHidden) return false;
            if (w.visibleFrom && w.visibleFrom > now) return false;
            if (w.visibleTo && w.visibleTo < now) return false;
          }
          return true;
        });
      }

      // Lấy tiến độ cho học sinh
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

        // Tạo lessonDto
        const lessonDto: LessonWithProgressDto = {
          lessonId: lesson.lessonId,
          title: lesson.title,
          contentType: lesson.contentType,
          description: lesson.description,
          videoUrl: lesson.videoUrl,
          documentUrl: lesson.documentUrl,
          documentFilename: lesson.documentFilename,
          documentFileType: lesson.documentFileType,
          documentFileSize: lesson.documentFileSize,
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
          ...(lesson.weekId != null && { weekId: Number(lesson.weekId) }),
        };

        lessonsWithProgress.push(lessonDto);
      }

      return lessonsWithProgress;
    } catch (error) {
      // Nếu bảng không tồn tại, trả về mảng rỗng
      if (
        error instanceof Error &&
        error.message?.includes('relation "lessons" does not exist')
      ) {
        console.log('Bảng lessons không tồn tại, trả về mảng rỗng');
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
      // Xác minh quyền truy cập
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
          weekId: assignment.weekId || undefined, // Bao gồm weekId từ bảng assignments
          submission,
        });
      }

      return assignmentsWithSubmission;
    } catch (error) {
      // Nếu bảng không tồn tại, trả về mảng rỗng
      if (
        error instanceof Error &&
        error.message?.includes('relation "assignments" does not exist')
      ) {
        console.log('Bảng assignments không tồn tại, trả về mảng rỗng');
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
      // Xác minh quyền truy cập
      await this.findOne(courseId, user);

      // Lấy quizzes của course thông qua bảng course_quizzes
      const courseQuizzes = await this.courseQuizRepository.find({
        where: { courseId },
        relations: ['quiz', 'quiz.questions'],
        order: { addedAt: 'DESC' },
      });

      const quizzesWithAttempts: QuizWithAttemptDto[] = [];

      for (const courseQuiz of courseQuizzes) {
        const quiz = courseQuiz.quiz;
        if (!quiz) continue;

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
          passingScore: quiz.passingPercentage,
          status: quiz.status,
          createdAt: quiz.createdAt.toISOString(),
          updatedAt: quiz.updatedAt.toISOString(),
          weekId: courseQuiz.weekId || undefined, // Bao gồm weekId từ bảng course_quizzes
          attempts,
          questionCount: quiz.questions?.length || 0,
        });
      }

      return quizzesWithAttempts;
    } catch (error) {
      // Nếu bảng không tồn tại, trả về mảng rỗng
      if (
        error instanceof Error &&
        error.message?.includes('relation "quizzes" does not exist')
      ) {
        console.log('Bảng quizzes không tồn tại, trả về mảng rỗng');
        return [];
      }
      throw error;
    }
  }

  async getCourseWeeks(courseId: number, user: AuthUser): Promise<any[]> {
    try {
      // Xác minh quyền truy cập
      await this.findOne(courseId, user);

      let weeks = await this.courseWeekRepository.find({
        where: { courseId },
        order: { orderIndex: 'ASC' },
      });

      if (user.role === UserRole.STUDENT) {
        const now = new Date();
        weeks = weeks.filter((w: CourseWeek) => {
          if (w.isHidden) return false;
          if (w.visibleFrom && w.visibleFrom > now) return false;
          if (w.visibleTo && w.visibleTo < now) return false;
          return true;
        });
      }

      return weeks.map((week) => ({
        weekId: week.weekId,
        title: week.title,
        description: week.description,
        visibleFrom: week.visibleFrom
          ? week.visibleFrom.toISOString()
          : undefined,
        visibleTo: week.visibleTo ? week.visibleTo.toISOString() : undefined,
        isHidden: week.isHidden === true,
        orderIndex: week.orderIndex,
        createdAt: week.createdAt.toISOString(),
        updatedAt: week.updatedAt.toISOString(),
      }));
    } catch (error) {
      // Nếu bảng không tồn tại, trả về mảng rỗng
      if (
        error instanceof Error &&
        error.message?.includes('relation "course_weeks" does not exist')
      ) {
        console.log('Bảng course_weeks không tồn tại, trả về mảng rỗng');
        return [];
      }
      throw error;
    }
  }

  async createWeek(
    courseId: number,
    createWeekDto: { title: string; description?: string },
    user: AuthUser,
  ): Promise<any> {
    // Xác minh quyền truy cập
    await this.findOne(courseId, user);

    // Lấy số lượng tuần hiện tại để xác định orderIndex
    const existingWeeks = await this.courseWeekRepository.find({
      where: { courseId },
      order: { orderIndex: 'DESC' },
      take: 1,
    });

    const orderIndex =
      existingWeeks.length > 0 ? existingWeeks[0].orderIndex + 1 : 1;

    const newWeek = this.courseWeekRepository.create({
      courseId,
      title: createWeekDto.title,
      description: createWeekDto.description,
      orderIndex,
    });

    const savedWeek = await this.courseWeekRepository.save(newWeek);

    return {
      weekId: savedWeek.weekId,
      title: savedWeek.title,
      description: savedWeek.description,
      orderIndex: savedWeek.orderIndex,
      createdAt: savedWeek.createdAt.toISOString(),
      updatedAt: savedWeek.updatedAt.toISOString(),
    };
  }

  async updateWeek(
    weekId: number,
    updateWeekDto: {
      title?: string;
      description?: string;
      orderIndex?: number;
      visibleFrom?: string | null;
      visibleTo?: string | null;
      isHidden?: boolean;
    },
    user: AuthUser,
  ): Promise<any> {
    const week = await this.courseWeekRepository.findOne({
      where: { weekId },
    });

    if (!week) {
      throw new NotFoundException('Không tìm thấy tuần học');
    }

    // Xác minh quyền truy cập
    await this.findOne(week.courseId, user);

    if (updateWeekDto.title !== undefined) {
      week.title = updateWeekDto.title;
    }
    if (updateWeekDto.description !== undefined) {
      week.description = updateWeekDto.description;
    }
    if (updateWeekDto.orderIndex !== undefined) {
      week.orderIndex = updateWeekDto.orderIndex;
    }
    if ('visibleFrom' in updateWeekDto) {
      week.visibleFrom = updateWeekDto.visibleFrom
        ? new Date(updateWeekDto.visibleFrom)
        : null;
    }
    if ('visibleTo' in updateWeekDto) {
      week.visibleTo = updateWeekDto.visibleTo
        ? new Date(updateWeekDto.visibleTo)
        : null;
    }
    if (updateWeekDto.isHidden !== undefined) {
      week.isHidden = !!updateWeekDto.isHidden;
    }

    const updatedWeek = await this.courseWeekRepository.save(week);

    return {
      weekId: updatedWeek.weekId,
      title: updatedWeek.title,
      description: updatedWeek.description,
      visibleFrom: updatedWeek.visibleFrom
        ? updatedWeek.visibleFrom.toISOString()
        : undefined,
      visibleTo: updatedWeek.visibleTo
        ? updatedWeek.visibleTo.toISOString()
        : undefined,
      orderIndex: updatedWeek.orderIndex,
      createdAt: updatedWeek.createdAt.toISOString(),
      updatedAt: updatedWeek.updatedAt.toISOString(),
    };
  }

  async deleteWeek(weekId: number, user: AuthUser): Promise<void> {
    const week = await this.courseWeekRepository.findOne({
      where: { weekId },
    });

    if (!week) {
      throw new NotFoundException('Week not found');
    }

    // Xác minh quyền truy cập
    await this.findOne(week.courseId, user);

    await this.courseWeekRepository.remove(week);
  }

  async reorderWeeks(
    courseId: number,
    weekIdsInOrder: number[],
    user: AuthUser,
  ): Promise<void> {
    // Xác minh quyền truy cập
    await this.findOne(courseId, user);

    if (!Array.isArray(weekIdsInOrder) || weekIdsInOrder.length === 0) {
      return;
    }

    const existing = await this.courseWeekRepository.find({
      where: { courseId },
      order: { orderIndex: 'ASC' },
    });

    const idSet = new Set(existing.map((w) => w.weekId));
    // Lọc chỉ lấy ids hợp lệ của khóa học này và giữ thứ tự
    const normalizedIds = weekIdsInOrder.filter((id) => idSet.has(id));
    if (normalizedIds.length !== existing.length) {
      // Thêm bất kỳ id thiếu nào vào cuối để giữ tính nhất quán
      for (const w of existing) {
        if (!normalizedIds.includes(w.weekId)) normalizedIds.push(w.weekId);
      }
    }

    // Cập nhật hai giai đoạn trong transaction để tránh xung đột unique
    await this.courseWeekRepository.manager.transaction(async (tm) => {
      // Giai đoạn 1: tăng tạm thời orderIndex để giải phóng vị trí mục tiêu
      await tm
        .createQueryBuilder()
        .update(CourseWeek)
        .set({ orderIndex: () => '"order_index" + 1000' })
        .where('courseId = :courseId AND weekId IN (:...ids)', {
          courseId,
          ids: normalizedIds,
        })
        .execute();

      // Giai đoạn 2: đặt thứ tự cuối cùng bằng biểu thức CASE
      const cases: string[] = [];
      for (let i = 0; i < normalizedIds.length; i++) {
        const id = normalizedIds[i];
        const newIdx = i + 1;
        cases.push(`WHEN ${id} THEN ${newIdx}`);
      }
      const caseExpr = `CASE "week_id" ${cases.join(' ')} ELSE "order_index" END`;

      await tm
        .createQueryBuilder()
        .update(CourseWeek)
        .set({ orderIndex: () => caseExpr })
        .where('courseId = :courseId AND weekId IN (:...ids)', {
          courseId,
          ids: normalizedIds,
        })
        .execute();
    });
  }

  async getCourseProgress(
    courseId: number,
    user: AuthUser,
  ): Promise<CourseProgressDto> {
    // Xác minh quyền truy cập
    await this.findOne(courseId, user);

    if (user.role !== UserRole.STUDENT) {
      throw new NotFoundException('Chỉ học sinh mới có tiến độ khóa học');
    }

    const enrollment = await this.enrollmentRepository.findOne({
      where: { userId: user.userId, courseId },
    });

    if (!enrollment) {
      throw new NotFoundException('Bạn chưa đăng ký khóa học này');
    }

    // Lấy tiến độ bài học
    const totalLessons = await this.lessonRepository.count({
      where: { courseId, status: 'published' },
    });

    const completedLessons = await this.lessonProgressRepository.count({
      where: {
        enrollmentId: enrollment.enrollmentId,
        status: 'completed',
      },
    });

    // Lấy tiến độ bài tập
    const totalAssignments = await this.assignmentRepository.count({
      where: { courseId, status: 'published' },
    });

    const submittedAssignments = await this.submissionRepository
      .createQueryBuilder('s')
      .innerJoin('s.assignment', 'a')
      .where('a.courseId = :courseId', { courseId })
      .andWhere('s.userId = :userId', { userId: user.userId })
      .getCount();

    // Lấy tiến độ câu hỏi (thông qua course_quizzes)
    const courseQuizzes = await this.courseQuizRepository.find({
      where: { courseId },
      relations: ['quiz'],
    });
    const totalQuizzes = courseQuizzes.filter(
      (cq) => cq.quiz?.status === 'published',
    ).length;

    // Lấy quiz IDs của course
    const quizIds = courseQuizzes.map((cq) => cq.quizId).filter(Boolean);
    const completedQuizzes =
      quizIds.length > 0
        ? await this.quizAttemptRepository
            .createQueryBuilder('qa')
            .where('qa.quizId IN (:...quizIds)', { quizIds })
            .andWhere('qa.userId = :userId', { userId: user.userId })
            .andWhere('qa.status = :status', { status: 'completed' })
            .getCount()
        : 0;

    // Tính điểm trung bình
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

  // Methods dành cho Manager
  async findAllForManager(user: AuthUser) {
    try {
      if (user.role !== UserRole.MANAGER && user.role !== UserRole.ADMIN) {
        throw new NotFoundException('Không có quyền truy cập');
      }

      const courses = await this.courseRepository.find({
        relations: ['courseTeachers', 'courseTeachers.teacher'],
        order: { createdAt: 'DESC' },
      });

      // Chuyển đổi dữ liệu để khớp với frontend
      return courses.map((course) => ({
        courseId: course.courseId,
        title: course.title,
        teacherName: course.courseTeachers ? course.courseTeachers.length : 0,
        status: course.status,
        createdAt: course.createdAt,
        submittedAt: course.createdAt, // Sử dụng createdAt làm submittedAt tạm thời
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
      monthlyStats,
    };
  }

  // Quản lý thành viên khóa học
  async getCourseMembers(courseId: number, user: AuthUser) {
    // Xác minh khóa học tồn tại và user có quyền truy cập
    const course = await this.findOne(courseId, user);

    // Lấy danh sách teachers (course teachers)
    const teachers =
      course.courseTeachers?.map((ct) => ({
        userId: ct.teacher.userId,
        username: ct.teacher.username,
        firstName: ct.teacher.firstName,
        lastName: ct.teacher.lastName,
        email: ct.teacher.email,
        role: ct.teacher.role,
        enrolledAt: ct.assignedAt.toISOString(),
        status: 'active',
        isPrimary: ct.isPrimary,
      })) || [];

    // Lấy danh sách students (enrolled users)
    const enrollments = await this.enrollmentRepository.find({
      where: { courseId },
      relations: ['user'],
    });

    const students = enrollments.map((enrollment) => ({
      userId: enrollment.user.userId,
      username: enrollment.user.username,
      firstName: enrollment.user.firstName,
      lastName: enrollment.user.lastName,
      email: enrollment.user.email,
      role: enrollment.user.role,
      enrolledAt: enrollment.enrolledAt.toISOString(),
      status: enrollment.status,
      progressPercentage: enrollment.progressPercentage,
    }));

    return {
      teachers,
      students,
    };
  }

  async addCourseMembers(
    courseId: number,
    payload: { userIds: number[]; role: 'teacher' | 'student' },
    user: AuthUser,
  ) {
    // Xác minh khóa học tồn tại và user có quyền truy cập
    const course = await this.findOne(courseId, user);

    if (payload.role === 'teacher') {
      // Thêm teachers vào khóa học
      const teachers: TeacherAssignmentDto[] = payload.userIds.map(
        (teacherId, index) => ({
          teacherId,
          isPrimary: index === 0, // Teacher đầu tiên là primary
        }),
      );

      await this.assignTeachersToCourse(courseId, teachers);
    } else if (payload.role === 'student') {
      // Đối với students, tạo enrollments
      const enrollments = payload.userIds.map((userId) =>
        this.enrollmentRepository.create({
          userId,
          courseId,
          status: 'enrolled',
          progressPercentage: 0,
        }),
      );

      await this.enrollmentRepository.save(enrollments);

      // Cập nhật số lượng đăng ký
      course.enrollmentCount = await this.enrollmentRepository.count({
        where: { courseId },
      });
      await this.courseRepository.save(course);
    }

    return { success: true };
  }

  async removeCourseMember(courseId: number, userId: number, user: AuthUser) {
    // Xác minh khóa học tồn tại và user có quyền truy cập
    const course = await this.findOne(courseId, user);

    // Kiểm tra xem user có phải là teacher không
    const courseTeacher = await this.courseTeacherRepository.findOne({
      where: { courseId, teacherId: userId },
    });

    if (courseTeacher) {
      // Xóa phân công teacher
      await this.courseTeacherRepository.remove(courseTeacher);
    } else {
      // Xóa đăng ký của student
      const enrollment = await this.enrollmentRepository.findOne({
        where: { courseId, userId },
      });

      if (!enrollment) {
        throw new NotFoundException('Người dùng không tham gia khóa học này');
      }

      await this.enrollmentRepository.remove(enrollment);

      // Cập nhật số lượng đăng ký
      course.enrollmentCount = await this.enrollmentRepository.count({
        where: { courseId },
      });
      await this.courseRepository.save(course);
    }

    return { success: true };
  }

  async setPrimaryTeacher(courseId: number, teacherId: number, user: AuthUser) {
    // Xác minh khóa học tồn tại và user có quyền truy cập
    await this.findOne(courseId, user);

    // Kiểm tra xem giáo viên có tồn tại trong khóa học không
    const courseTeacher = await this.courseTeacherRepository.findOne({
      where: { courseId, teacherId },
    });

    if (!courseTeacher) {
      throw new NotFoundException('Giáo viên không tồn tại trong khóa học');
    }

    // Đặt tất cả giáo viên là không phải primary trước
    await this.courseTeacherRepository.update(
      { courseId },
      { isPrimary: false },
    );

    // Đặt giáo viên đã chọn là primary
    await this.courseTeacherRepository.update(
      { courseId, teacherId },
      { isPrimary: true },
    );

    return { success: true };
  }

  // Các phương thức quản lý bài học
  async createLesson(
    courseId: number,
    createLessonDto: CreateLessonDto,
    user: AuthUser,
  ): Promise<Lesson> {
    // Xác minh quyền truy cập khóa học
    const course = await this.findOne(courseId, user);

    // Kiểm tra xem người dùng có phải giáo viên của khóa học này không
    const isTeacherOfCourse = course.courseTeachers?.some(
      (ct) => ct.teacherId === user.userId,
    );
    if (user.role !== UserRole.ADMIN && !isTeacherOfCourse) {
      throw new NotFoundException(`Khóa học với ID ${courseId} không tồn tại`);
    }

    // Tự động tính orderIndex nếu không được cung cấp
    let orderIndex = createLessonDto.orderIndex;

    if (!orderIndex) {
      const result = await this.lessonRepository
        .createQueryBuilder('lesson')
        .select('MAX(lesson.orderIndex)', 'max')
        .where('lesson.courseId = :courseId', { courseId })
        .getRawOne<{ max: string }>();

      const maxOrderIndex = result?.max ? parseInt(result.max, 10) : 0;
      orderIndex = maxOrderIndex + 1;
    }

    const lesson = this.lessonRepository.create({
      courseId,
      weekId: createLessonDto.weekId,
      contentType: createLessonDto.contentType || 'video',
      title: createLessonDto.title,
      description: createLessonDto.description,
      videoUrl: createLessonDto.videoUrl,
      documentUrl: createLessonDto.documentUrl,
      documentFilename: createLessonDto.documentFilename,
      documentFileType: createLessonDto.documentFileType,
      documentFileSize: createLessonDto.documentFileSize,
      visibleFrom:
        createLessonDto.visibleFrom != null
          ? new Date(createLessonDto.visibleFrom)
          : undefined,
      visibleTo:
        createLessonDto.visibleTo != null
          ? new Date(createLessonDto.visibleTo)
          : undefined,
      orderIndex,
      status: createLessonDto.status || 'draft',
    });

    return this.lessonRepository.save(lesson);
  }

  async createQuiz(
    courseId: number,
    createQuizDto: CreateQuizDto,
    user: AuthUser,
  ): Promise<Quiz> {
    // Tạo quiz độc lập trước (không có course_id)
    const quiz = this.quizRepository.create({
      createdBy: user.userId,
      title: createQuizDto.title,
      description: createQuizDto.description,
      timeLimitMinutes: createQuizDto.timeLimitMinutes || 60,
      maxAttempts: createQuizDto.maxAttempts || 3,
      passingPercentage: createQuizDto.passingPercentage,
      pointsPerQuestion: createQuizDto.pointsPerQuestion,
      shuffleQuestions: createQuizDto.shuffleQuestions,
      shuffleAnswers: createQuizDto.shuffleAnswers,
      showPoints: createQuizDto.showPoints,
      showAnswers: createQuizDto.showAnswers,
      status: createQuizDto.status || 'draft',
    });

    const savedQuiz = await this.quizRepository.save(quiz);

    // Tạo các câu hỏi
    for (const questionDto of createQuizDto.questions) {
      const questionData: Partial<QuizQuestion> = {
        quizId: savedQuiz.quizId,
        questionText: questionDto.questionText,
        questionType: questionDto.questionType,
        questionImage: questionDto.questionImage,
        options: questionDto.options.map((opt) => ({
          id: opt.id,
          text: opt.text,
          image: opt.image,
          isCorrect: opt.isCorrect,
          order: opt.order,
        })),
        points: questionDto.points || 1,
        required:
          questionDto.required !== undefined ? questionDto.required : true,
        orderIndex: questionDto.orderIndex,
      };

      // Chỉ thêm correctAnswer nếu có giá trị (cho short_answer và essay)
      if (
        questionDto.correctAnswer !== undefined &&
        questionDto.correctAnswer !== null
      ) {
        questionData.correctAnswer = questionDto.correctAnswer;
      }

      const question = this.quizQuestionRepository.create(questionData);

      await this.quizQuestionRepository.save(question);
    }

    // Nếu có courseId, thêm quiz vào course
    if (courseId) {
      await this.addQuizToCourse(
        courseId,
        savedQuiz.quizId,
        createQuizDto.weekId,
        user,
      );
    }

    // Tải lại quiz kèm câu hỏi để trả về
    return this.quizRepository.findOne({
      where: { quizId: savedQuiz.quizId },
      relations: ['questions'],
    }) as Promise<Quiz>;
  }

  /**
   * Tạo quiz độc lập (không cần courseId)
   */
  async createStandaloneQuiz(
    createQuizDto: CreateQuizDto,
    user: AuthUser,
  ): Promise<Quiz> {
    // Chỉ teacher và admin mới có thể tạo quiz độc lập
    if (user.role !== UserRole.TEACHER && user.role !== UserRole.ADMIN) {
      throw new NotFoundException('Chỉ giáo viên và admin mới có thể tạo quiz');
    }

    // Generate slug từ title
    const baseSlug = generateSlug(createQuizDto.title);
    const slug = await generateUniqueSlug(baseSlug, async (s) => {
      const existing = await this.quizRepository.findOne({
        where: { slug: s },
      });
      return !!existing;
    });

    // Tạo quiz độc lập (không có course_id)
    const quiz = this.quizRepository.create({
      createdBy: user.userId,
      title: createQuizDto.title,
      slug,
      description: createQuizDto.description,
      timeLimitMinutes: createQuizDto.timeLimitMinutes || 60,
      maxAttempts: createQuizDto.maxAttempts || 3,
      passingPercentage: createQuizDto.passingPercentage,
      pointsPerQuestion: createQuizDto.pointsPerQuestion,
      shuffleQuestions: createQuizDto.shuffleQuestions,
      shuffleAnswers: createQuizDto.shuffleAnswers,
      showPoints: createQuizDto.showPoints,
      showAnswers: createQuizDto.showAnswers,
      status: createQuizDto.status || 'draft',
    });

    const savedQuiz = await this.quizRepository.save(quiz);

    // Tạo các câu hỏi
    for (const questionDto of createQuizDto.questions) {
      const questionData: Partial<QuizQuestion> = {
        quizId: savedQuiz.quizId,
        questionText: questionDto.questionText,
        questionType: questionDto.questionType,
        questionImage: questionDto.questionImage,
        options: questionDto.options.map((opt) => ({
          id: opt.id,
          text: opt.text,
          image: opt.image,
          isCorrect: opt.isCorrect,
          order: opt.order,
        })),
        points: questionDto.points || 1,
        required:
          questionDto.required !== undefined ? questionDto.required : true,
        orderIndex: questionDto.orderIndex,
      };

      // Chỉ thêm correctAnswer nếu có giá trị (cho short_answer và essay)
      if (
        questionDto.correctAnswer !== undefined &&
        questionDto.correctAnswer !== null
      ) {
        questionData.correctAnswer = questionDto.correctAnswer;
      }

      const question = this.quizQuestionRepository.create(questionData);

      await this.quizQuestionRepository.save(question);
    }

    // Nếu có courseId trong DTO, thêm quiz vào course
    if (createQuizDto.courseId) {
      await this.addQuizToCourse(
        createQuizDto.courseId,
        savedQuiz.quizId,
        createQuizDto.weekId,
        user,
      );
    }

    // Tải lại quiz kèm câu hỏi để trả về
    return this.quizRepository.findOne({
      where: { quizId: savedQuiz.quizId },
      relations: ['questions'],
    }) as Promise<Quiz>;
  }

  /**
   * Thêm quiz vào course (many-to-many)
   */
  async addQuizToCourse(
    courseId: number,
    quizId: number,
    weekId?: number,
    user?: AuthUser,
  ): Promise<CourseQuiz> {
    // Xác minh quyền truy cập course
    if (user) {
      await this.findOne(courseId, user);
    }

    // Kiểm tra xem quiz đã được thêm vào course chưa
    const existing = await this.courseQuizRepository.findOne({
      where: { courseId, quizId },
    });

    if (existing) {
      // Cập nhật weekId nếu cần
      if (weekId !== undefined) {
        existing.weekId = weekId || undefined;
        return this.courseQuizRepository.save(existing);
      }
      return existing;
    }

    // Tạo mới course_quiz
    const courseQuiz = this.courseQuizRepository.create({
      courseId,
      quizId,
      weekId: weekId || undefined,
    });

    return this.courseQuizRepository.save(courseQuiz);
  }

  /**
   * Xóa quiz khỏi course
   */
  async removeQuizFromCourse(
    courseId: number,
    quizId: number,
    user: AuthUser,
  ): Promise<void> {
    // Xác minh quyền truy cập khóa học
    await this.findOne(courseId, user);

    const courseQuiz = await this.courseQuizRepository.findOne({
      where: { courseId, quizId },
    });

    if (!courseQuiz) {
      throw new NotFoundException('Quiz không tồn tại trong khóa học này');
    }

    await this.courseQuizRepository.remove(courseQuiz);
  }

  async updateQuiz(
    quizId: number,
    updateQuizDto: Partial<CreateQuizDto>,
    user: AuthUser,
  ): Promise<Quiz> {
    // Xác minh quiz tồn tại và người dùng có quyền
    const quiz = await this.getQuizById(quizId, user);

    // Cập nhật thông tin cơ bản của quiz
    if (
      updateQuizDto.title !== undefined &&
      updateQuizDto.title !== quiz.title
    ) {
      quiz.title = updateQuizDto.title;
      // Generate slug mới khi title thay đổi
      const baseSlug = generateSlug(updateQuizDto.title);
      quiz.slug = await generateUniqueSlug(baseSlug, async (s) => {
        const existing = await this.quizRepository.findOne({
          where: { slug: s },
        });
        return !!existing && existing.quizId !== quiz.quizId;
      });
    }
    if (updateQuizDto.description !== undefined) {
      quiz.description = updateQuizDto.description;
    }
    if (updateQuizDto.timeLimitMinutes !== undefined) {
      quiz.timeLimitMinutes = updateQuizDto.timeLimitMinutes;
    }
    if (updateQuizDto.maxAttempts !== undefined) {
      quiz.maxAttempts = updateQuizDto.maxAttempts;
    }
    if (updateQuizDto.passingPercentage !== undefined) {
      quiz.passingPercentage = updateQuizDto.passingPercentage;
    }
    if (updateQuizDto.pointsPerQuestion !== undefined) {
      quiz.pointsPerQuestion = updateQuizDto.pointsPerQuestion;
    }
    if (updateQuizDto.shuffleQuestions !== undefined) {
      quiz.shuffleQuestions = updateQuizDto.shuffleQuestions;
    }
    if (updateQuizDto.shuffleAnswers !== undefined) {
      quiz.shuffleAnswers = updateQuizDto.shuffleAnswers;
    }
    if (updateQuizDto.showPoints !== undefined) {
      quiz.showPoints = updateQuizDto.showPoints;
    }
    if (updateQuizDto.showAnswers !== undefined) {
      quiz.showAnswers = updateQuizDto.showAnswers;
    }
    if (updateQuizDto.status !== undefined) {
      quiz.status = updateQuizDto.status;
    }

    await this.quizRepository.save(quiz);

    // Cập nhật danh sách câu hỏi nếu có
    if (updateQuizDto.questions !== undefined) {
      // Xóa các câu hỏi hiện có
      await this.quizQuestionRepository.delete({ quizId });

      // Tạo các câu hỏi mới
      for (const questionDto of updateQuizDto.questions) {
        const questionData: Partial<QuizQuestion> = {
          quizId: quiz.quizId,
          questionText: questionDto.questionText,
          questionType: questionDto.questionType,
          questionImage: questionDto.questionImage,
          options: questionDto.options.map((opt) => ({
            id: opt.id,
            text: opt.text,
            image: opt.image,
            isCorrect: opt.isCorrect,
            order: opt.order,
          })),
          points: questionDto.points || 1,
          required:
            questionDto.required !== undefined ? questionDto.required : true,
          orderIndex: questionDto.orderIndex,
        };

        // Chỉ thêm correctAnswer nếu có giá trị (cho short_answer và essay)
        if (
          questionDto.correctAnswer !== undefined &&
          questionDto.correctAnswer !== null
        ) {
          questionData.correctAnswer = questionDto.correctAnswer;
        }

        const question = this.quizQuestionRepository.create(questionData);

        await this.quizQuestionRepository.save(question);
      }
    }

    // Tải lại quiz kèm câu hỏi
    return this.quizRepository.findOne({
      where: { quizId },
      relations: ['questions'],
    }) as Promise<Quiz>;
  }

  async updateLesson(
    lessonId: number,
    updateLessonDto: UpdateLessonDto,
    user: AuthUser,
  ): Promise<Lesson> {
    const lesson = await this.lessonRepository.findOne({
      where: { lessonId },
      relations: ['course', 'course.courseTeachers'],
    });

    if (!lesson) {
      throw new NotFoundException(`Bài học với ID ${lessonId} không tồn tại`);
    }

    // Kiểm tra xem người dùng có phải giáo viên của khóa học này không
    const isTeacherOfCourse = lesson.course?.courseTeachers?.some(
      (ct) => ct.teacherId === user.userId,
    );
    if (user.role !== UserRole.ADMIN && !isTeacherOfCourse) {
      throw new NotFoundException(`Bài học với ID ${lessonId} không tồn tại`);
    }

    // Ánh xạ các trường cơ bản
    Object.assign(lesson, {
      title: updateLessonDto.title ?? lesson.title,
      description: updateLessonDto.description ?? lesson.description,
      videoUrl: updateLessonDto.videoUrl ?? lesson.videoUrl,
      documentUrl: updateLessonDto.documentUrl ?? lesson.documentUrl,
      documentFilename:
        updateLessonDto.documentFilename ?? lesson.documentFilename,
      documentFileType:
        updateLessonDto.documentFileType ?? lesson.documentFileType,
      documentFileSize:
        updateLessonDto.documentFileSize ?? lesson.documentFileSize,
      contentType: updateLessonDto.contentType ?? lesson.contentType,
      weekId:
        updateLessonDto.weekId !== undefined
          ? updateLessonDto.weekId
          : lesson.weekId,
      orderIndex:
        updateLessonDto.orderIndex !== undefined
          ? updateLessonDto.orderIndex
          : lesson.orderIndex,
      status: updateLessonDto.status ?? lesson.status,
    });

    if ('visibleFrom' in updateLessonDto) {
      lesson.visibleFrom = updateLessonDto.visibleFrom
        ? new Date(updateLessonDto.visibleFrom)
        : null;
    }
    if ('visibleTo' in updateLessonDto) {
      lesson.visibleTo = updateLessonDto.visibleTo
        ? new Date(updateLessonDto.visibleTo)
        : null;
    }
    return this.lessonRepository.save(lesson);
  }

  async deleteLesson(lessonId: number, user: AuthUser): Promise<void> {
    console.log(
      'Attempting to delete lesson:',
      lessonId,
      'by user:',
      user.userId,
    );

    const lesson = await this.lessonRepository.findOne({
      where: { lessonId },
      relations: ['course', 'course.courseTeachers'],
    });

    console.log('Lesson found:', lesson ? 'yes' : 'no');
    if (!lesson) {
      console.error(`Lesson with ID ${lessonId} not found`);
      throw new NotFoundException(`Bài học với ID ${lessonId} không tồn tại`);
    }

    console.log('Course ID:', lesson.courseId);
    console.log('Course exists:', !!lesson.course);
    console.log('Course teachers:', lesson.course?.courseTeachers?.length || 0);

    // Kiểm tra xem người dùng có phải giáo viên của khóa học này không
    const isTeacherOfCourse = lesson.course?.courseTeachers?.some(
      (ct) => ct.teacherId === user.userId,
    );

    console.log('Is teacher of course:', isTeacherOfCourse);
    console.log('User role:', user.role);

    if (user.role !== UserRole.ADMIN && !isTeacherOfCourse) {
      console.error(
        `User ${user.userId} does not have permission to delete lesson ${lessonId}`,
      );
      throw new NotFoundException(`Bài học với ID ${lessonId} không tồn tại`);
    }

    try {
      console.log('Starting deletion process...');

      // Xóa file vật lý (nếu có)
      if (lesson.documentUrl || lesson.videoUrl) {
        const fs = await import('fs');
        const path = await import('path');

        const uploadBaseDir =
          process.env.UPLOAD_DIR ||
          path.join(__dirname, '..', '..', '..', '..', 'uploads');

        // Xóa file document (nếu có)
        if (lesson.documentUrl && !lesson.documentUrl.startsWith('http')) {
          const documentPath = path.join(
            uploadBaseDir,
            lesson.documentUrl.replace(/^\//, ''),
          );
          try {
            if (fs.existsSync(documentPath)) {
              fs.unlinkSync(documentPath);
              console.log('Deleted document file:', documentPath);
            }
          } catch (fileError) {
            console.error('Error deleting document file:', fileError);
          }
        }

        // Xóa file video (nếu có)
        if (lesson.videoUrl && !lesson.videoUrl.startsWith('http')) {
          const videoPath = path.join(
            uploadBaseDir,
            lesson.videoUrl.replace(/^\//, ''),
          );
          try {
            if (fs.existsSync(videoPath)) {
              fs.unlinkSync(videoPath);
              console.log('Deleted video file:', videoPath);
            }
          } catch (fileError) {
            console.error('Error deleting video file:', fileError);
          }
        }
      }

      // Xóa các bản ghi tiến độ bài học liên quan
      const progressResult = await this.lessonProgressRepository.delete({
        lessonId: lessonId,
      });
      console.log('Deleted progress records:', progressResult.affected);

      // Xóa các tài liệu đính kèm bài học liên quan
      const attachmentResult = await this.lessonAttachmentRepository.delete({
        lessonId: lessonId,
      });
      console.log('Deleted attachments:', attachmentResult.affected);

      // Xóa bài học
      await this.lessonRepository.remove(lesson);
      console.log('Lesson deleted successfully');
    } catch (error) {
      console.error('Error deleting lesson:', error);
      console.error('Error details:', JSON.stringify(error, null, 2));
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      throw new NotFoundException(`Lỗi khi xóa bài học: ${errorMessage}`);
    }
  }

  async addAttachmentToLesson(
    lessonId: number,
    createAttachmentDto: CreateAttachmentDto,
    user: AuthUser,
  ): Promise<LessonAttachment> {
    const lesson = await this.lessonRepository.findOne({
      where: { lessonId },
      relations: ['course', 'course.courseTeachers'],
    });

    if (!lesson) {
      throw new NotFoundException(`Bài học với ID ${lessonId} không tồn tại`);
    }

    // Kiểm tra xem người dùng có phải giáo viên của khóa học này không
    const isTeacherOfCourse = lesson.course?.courseTeachers?.some(
      (ct) => ct.teacherId === user.userId,
    );
    if (user.role !== UserRole.ADMIN && !isTeacherOfCourse) {
      throw new NotFoundException(`Bài học với ID ${lessonId} không tồn tại`);
    }

    const attachment = this.lessonAttachmentRepository.create({
      lessonId,
      filename: createAttachmentDto.filename,
      fileUrl: createAttachmentDto.fileUrl,
      fileType: createAttachmentDto.fileType,
      fileSize: createAttachmentDto.fileSize,
    });

    return this.lessonAttachmentRepository.save(attachment);
  }

  async deleteAttachment(
    lessonId: number,
    attachmentId: number,
    user: AuthUser,
  ): Promise<void> {
    const lesson = await this.lessonRepository.findOne({
      where: { lessonId },
      relations: ['course', 'course.courseTeachers'],
    });

    if (!lesson) {
      throw new NotFoundException(`Bài học với ID ${lessonId} không tồn tại`);
    }

    // Kiểm tra xem người dùng có phải giáo viên của khóa học này không
    const isTeacherOfCourse = lesson.course?.courseTeachers?.some(
      (ct) => ct.teacherId === user.userId,
    );
    if (user.role !== UserRole.ADMIN && !isTeacherOfCourse) {
      throw new NotFoundException(`Bài học với ID ${lessonId} không tồn tại`);
    }

    const attachment = await this.lessonAttachmentRepository.findOne({
      where: { attachmentId, lessonId },
    });

    if (!attachment) {
      throw new NotFoundException(
        `Tài liệu với ID ${attachmentId} không tồn tại`,
      );
    }

    await this.lessonAttachmentRepository.remove(attachment);
  }

  // Assignment Management
  async createAssignment(
    courseId: number,
    createAssignmentDto: CreateAssignmentDto,
    user: AuthUser,
  ): Promise<Assignment> {
    // Kiểm tra quyền truy cập khóa học
    const course = await this.findOne(courseId, user);

    // Kiểm tra xem người dùng có phải giáo viên của khóa học này không
    const isTeacherOfCourse = course.courseTeachers?.some(
      (ct) => ct.teacherId === user.userId,
    );
    if (user.role !== UserRole.ADMIN && !isTeacherOfCourse) {
      throw new ForbiddenException(
        'Bạn không có quyền tạo bài tập cho khóa học này',
      );
    }

    // Kiểm tra weekId nếu có
    if (createAssignmentDto.weekId) {
      const week = await this.courseWeekRepository.findOne({
        where: { weekId: createAssignmentDto.weekId, courseId },
      });
      if (!week) {
        throw new NotFoundException(
          `Tuần với ID ${createAssignmentDto.weekId} không tồn tại trong khóa học này`,
        );
      }
    }

    const assignment = this.assignmentRepository.create({
      courseId,
      title: createAssignmentDto.title,
      description: createAssignmentDto.description,
      maxScore: createAssignmentDto.maxScore,
      dueDate: createAssignmentDto.dueDate
        ? new Date(createAssignmentDto.dueDate)
        : undefined,
      weekId: createAssignmentDto.weekId || undefined,
      status: createAssignmentDto.status || 'draft',
    });

    return await this.assignmentRepository.save(assignment);
  }

  async updateAssignment(
    assignmentId: number,
    updateAssignmentDto: UpdateAssignmentDto,
    user: AuthUser,
  ): Promise<Assignment> {
    const assignment = await this.assignmentRepository.findOne({
      where: { assignmentId },
      relations: ['course', 'course.courseTeachers'],
    });

    if (!assignment) {
      throw new NotFoundException(
        `Bài tập với ID ${assignmentId} không tồn tại`,
      );
    }

    // Kiểm tra xem người dùng có phải giáo viên của khóa học này không
    const isTeacherOfCourse = assignment.course?.courseTeachers?.some(
      (ct) => ct.teacherId === user.userId,
    );
    if (user.role !== UserRole.ADMIN && !isTeacherOfCourse) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa bài tập này');
    }

    // Kiểm tra weekId nếu có thay đổi
    if (
      updateAssignmentDto.weekId !== undefined &&
      updateAssignmentDto.weekId !== assignment.weekId
    ) {
      if (updateAssignmentDto.weekId !== null) {
        const week = await this.courseWeekRepository.findOne({
          where: {
            weekId: updateAssignmentDto.weekId,
            courseId: assignment.courseId,
          },
        });
        if (!week) {
          throw new NotFoundException(
            `Tuần với ID ${updateAssignmentDto.weekId} không tồn tại trong khóa học này`,
          );
        }
      }
    }

    // Cập nhật các trường
    if (updateAssignmentDto.title !== undefined) {
      assignment.title = updateAssignmentDto.title;
    }
    if (updateAssignmentDto.description !== undefined) {
      assignment.description = updateAssignmentDto.description;
    }
    if (updateAssignmentDto.maxScore !== undefined) {
      assignment.maxScore = updateAssignmentDto.maxScore;
    }
    if ('dueDate' in updateAssignmentDto) {
      assignment.dueDate = updateAssignmentDto.dueDate
        ? new Date(updateAssignmentDto.dueDate)
        : undefined;
    }
    if ('weekId' in updateAssignmentDto) {
      assignment.weekId = updateAssignmentDto.weekId || undefined;
    }
    if (updateAssignmentDto.status !== undefined) {
      assignment.status = updateAssignmentDto.status;
    }

    return this.assignmentRepository.save(assignment);
  }

  async deleteAssignment(assignmentId: number, user: AuthUser): Promise<void> {
    const assignment = await this.assignmentRepository.findOne({
      where: { assignmentId },
      relations: ['course', 'course.courseTeachers'],
    });

    if (!assignment) {
      throw new NotFoundException(
        `Bài tập với ID ${assignmentId} không tồn tại`,
      );
    }

    // Kiểm tra xem người dùng có phải giáo viên của khóa học này không
    const isTeacherOfCourse = assignment.course?.courseTeachers?.some(
      (ct) => ct.teacherId === user.userId,
    );
    if (user.role !== UserRole.ADMIN && !isTeacherOfCourse) {
      throw new ForbiddenException('Bạn không có quyền xóa bài tập này');
    }

    // Xóa tất cả submissions liên quan trước
    const submissions = await this.submissionRepository.find({
      where: { assignmentId },
    });
    if (submissions.length > 0) {
      await this.submissionRepository.remove(submissions);
    }

    // Xóa assignment
    await this.assignmentRepository.remove(assignment);
  }
}
