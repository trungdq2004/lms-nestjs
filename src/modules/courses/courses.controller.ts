import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ParseIntPipe,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { CoursesService } from './courses.service';
import { JwtAuthGuard, PermissionsGuard } from '../auth/guards';
import { GetUser, Permissions } from '../auth/decorators';
import { Permission } from '../../common/enums/permissions.enum';
import type { AuthUser } from '../auth/interfaces/user.interface';
import {
  CourseDetailDto,
  LessonWithProgressDto,
  AssignmentWithSubmissionDto,
  QuizWithAttemptDto,
  CourseProgressDto,
} from './dto/course-detail.dto';
import { CreateCourseDto } from './dto/create-course.dto';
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
import { ReorderWeeksDto } from './dto/week.dto';

@Controller('courses')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  /**
   * Helper để resolve courseId từ slug hoặc numeric ID
   */
  private async resolveCourseId(id: string, user: AuthUser): Promise<number> {
    const numericId = parseInt(id, 10);
    if (!isNaN(numericId) && numericId.toString() === id) {
      return numericId;
    }
    const course = await this.coursesService.findOneBySlug(id, user);
    return course.courseId;
  }

  @Get()
  findAll(@Query() query: CourseQueryDto) {
    return this.coursesService.findAll(query);
  }

  @UseGuards(JwtAuthGuard)
  @Get('my')
  findMine(
    @GetUser() user: AuthUser,
    @Query('academicYear') academicYear?: string,
  ) {
    return this.coursesService.findMyCourses(
      user.userId,
      user.role,
      academicYear,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  findOne(@Param('id') id: string, @GetUser() user: AuthUser) {
    // Kiểm tra nếu là số thì dùng ID, nếu không thì dùng slug
    const numericId = parseInt(id, 10);
    if (!isNaN(numericId) && numericId.toString() === id) {
      return this.coursesService.findOne(numericId, user);
    }
    return this.coursesService.findOneBySlug(id, user);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Body() createCourseDto: CreateCourseDto, @GetUser() user: AuthUser) {
    // Tự động gán teacher nếu user là teacher và chưa có teachers
    if (
      user.role === UserRole.TEACHER &&
      (!createCourseDto.teachers || createCourseDto.teachers.length === 0)
    ) {
      createCourseDto.teachers = [
        {
          teacherId: user.userId,
          isPrimary: true,
        },
      ];
    }
    return this.coursesService.create(createCourseDto);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() updateCourseDto: UpdateCourseDto,
    @GetUser() user: AuthUser,
  ) {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.update(courseId, updateCourseDto, user);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async remove(@Param('id') id: string, @GetUser() user: AuthUser) {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.remove(courseId, user);
  }

  // Các endpoint dành cho quản lý
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(Permission.MANAGER_COURSES)
  @Get('manager/all')
  findAllForManager(@GetUser() user: AuthUser) {
    return this.coursesService.findAllForManager(user);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id/approve')
  async approveCourse(@Param('id') id: string, @GetUser() user: AuthUser) {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.approveCourse(courseId, user);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id/reject')
  async rejectCourse(@Param('id') id: string, @GetUser() user: AuthUser) {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.rejectCourse(courseId, user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('manager/stats')
  getManagerCourseStats(@GetUser() user: AuthUser) {
    return this.coursesService.getManagerCourseStats(user);
  }

  // Các endpoint chi tiết khóa học
  @UseGuards(JwtAuthGuard)
  @Get(':id/detail')
  async getCourseDetail(
    @Param('id') id: string,
    @GetUser() user: AuthUser,
  ): Promise<CourseDetailDto> {
    return this.coursesService.getCourseDetail(id, user);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/lessons')
  async getCourseLessons(
    @Param('id') id: string,
    @GetUser() user: AuthUser,
  ): Promise<LessonWithProgressDto[]> {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.getCourseLessons(courseId, user);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/assignments')
  async getCourseAssignments(
    @Param('id') id: string,
    @GetUser() user: AuthUser,
  ): Promise<AssignmentWithSubmissionDto[]> {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.getCourseAssignments(courseId, user);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/quizzes')
  async getCourseQuizzes(
    @Param('id') id: string,
    @GetUser() user: AuthUser,
  ): Promise<QuizWithAttemptDto[]> {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.getCourseQuizzes(courseId, user);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/quizzes')
  async createQuiz(
    @Param('id') id: string,
    @Body() createQuizDto: CreateQuizDto,
    @GetUser() user: AuthUser,
  ) {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.createQuiz(courseId, createQuizDto, user);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/quizzes/:quizId')
  async addQuizToCourse(
    @Param('id') id: string,
    @Param('quizId', ParseIntPipe) quizId: number,
    @Body() body: { weekId?: number },
    @GetUser() user: AuthUser,
  ) {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.addQuizToCourse(
      courseId,
      quizId,
      body.weekId,
      user,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id/quizzes/:quizId')
  async removeQuizFromCourse(
    @Param('id') id: string,
    @Param('quizId', ParseIntPipe) quizId: number,
    @GetUser() user: AuthUser,
  ) {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.removeQuizFromCourse(courseId, quizId, user);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/weeks')
  async getCourseWeeks(@Param('id') id: string, @GetUser() user: AuthUser) {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.getCourseWeeks(courseId, user);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id/weeks/reorder')
  async reorderWeeks(
    @Param('id') id: string,
    @Body() payload: ReorderWeeksDto,
    @GetUser() user: AuthUser,
  ): Promise<void> {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.reorderWeeks(courseId, payload.weekIds, user);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/weeks')
  async createWeek(
    @Param('id') id: string,
    @Body() createWeekDto: { title: string; description?: string },
    @GetUser() user: AuthUser,
  ): Promise<any> {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.createWeek(courseId, createWeekDto, user);
  }

  @UseGuards(JwtAuthGuard)
  @Put('weeks/:id')
  async updateWeek(
    @Param('id', ParseIntPipe) weekId: number,
    @Body()
    updateWeekDto: {
      title?: string;
      description?: string;
      orderIndex?: number;
      visibleFrom?: string | null;
      visibleTo?: string | null;
    },
    @GetUser() user: AuthUser,
  ): Promise<any> {
    return this.coursesService.updateWeek(weekId, updateWeekDto, user);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('weeks/:id')
  async deleteWeek(
    @Param('id', ParseIntPipe) weekId: number,
    @GetUser() user: AuthUser,
  ): Promise<void> {
    return this.coursesService.deleteWeek(weekId, user);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/progress')
  async getCourseProgress(
    @Param('id') id: string,
    @GetUser() user: AuthUser,
  ): Promise<CourseProgressDto> {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.getCourseProgress(courseId, user);
  }

  // Quản lý thành viên khóa học
  // Cho phép người dùng đã đăng nhập; service kiểm tra: Admin hoặc giáo viên của khóa
  @UseGuards(JwtAuthGuard)
  @Get(':id/members')
  async getCourseMembers(@Param('id') id: string, @GetUser() user: AuthUser) {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.getCourseMembers(courseId, user);
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(Permission.ADMIN_COURSES)
  @Post(':id/members')
  async addCourseMembers(
    @Param('id') id: string,
    @Body() payload: { userIds: number[]; role: 'teacher' | 'student' },
    @GetUser() user: AuthUser,
  ) {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.addCourseMembers(courseId, payload, user);
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(Permission.ADMIN_COURSES)
  @Delete(':id/members/:userId')
  async removeCourseMember(
    @Param('id') id: string,
    @Param('userId', ParseIntPipe) userId: number,
    @GetUser() user: AuthUser,
  ) {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.removeCourseMember(courseId, userId, user);
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(Permission.ADMIN_COURSES)
  @Patch(':id/teachers/:teacherId/set-primary')
  async setPrimaryTeacher(
    @Param('id') id: string,
    @Param('teacherId', ParseIntPipe) teacherId: number,
    @GetUser() user: AuthUser,
  ) {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.setPrimaryTeacher(courseId, teacherId, user);
  }

  // Quản lý bài học
  @UseGuards(JwtAuthGuard)
  @Post(':id/lessons')
  async createLesson(
    @Param('id') id: string,
    @Body() createLessonDto: CreateLessonDto,
    @GetUser() user: AuthUser,
  ) {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.createLesson(courseId, createLessonDto, user);
  }

  @UseGuards(JwtAuthGuard)
  @Put('lessons/:id')
  updateLesson(
    @Param('id', ParseIntPipe) lessonId: number,
    @Body() updateLessonDto: UpdateLessonDto,
    @GetUser() user: AuthUser,
  ) {
    return this.coursesService.updateLesson(lessonId, updateLessonDto, user);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('lessons/:id')
  deleteLesson(
    @Param('id', ParseIntPipe) lessonId: number,
    @GetUser() user: AuthUser,
  ) {
    return this.coursesService.deleteLesson(lessonId, user);
  }

  @UseGuards(JwtAuthGuard)
  @Post('lessons/:id/attachments')
  addAttachmentToLesson(
    @Param('id', ParseIntPipe) lessonId: number,
    @Body() createAttachmentDto: CreateAttachmentDto,
    @GetUser() user: AuthUser,
  ) {
    return this.coursesService.addAttachmentToLesson(
      lessonId,
      createAttachmentDto,
      user,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Delete('lessons/:lessonId/attachments/:attachmentId')
  deleteAttachment(
    @Param('lessonId', ParseIntPipe) lessonId: number,
    @Param('attachmentId', ParseIntPipe) attachmentId: number,
    @GetUser() user: AuthUser,
  ) {
    return this.coursesService.deleteAttachment(lessonId, attachmentId, user);
  }

  // Assignment Management
  @UseGuards(JwtAuthGuard)
  @Post(':id/assignments')
  async createAssignment(
    @Param('id') id: string,
    @Body() createAssignmentDto: CreateAssignmentDto,
    @GetUser() user: AuthUser,
  ) {
    const courseId = await this.resolveCourseId(id, user);
    return this.coursesService.createAssignment(
      courseId,
      createAssignmentDto,
      user,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Put('assignments/:id')
  async updateAssignment(
    @Param('id', ParseIntPipe) assignmentId: number,
    @Body() updateAssignmentDto: UpdateAssignmentDto,
    @GetUser() user: AuthUser,
  ) {
    return this.coursesService.updateAssignment(
      assignmentId,
      updateAssignmentDto,
      user,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Delete('assignments/:id')
  async deleteAssignment(
    @Param('id', ParseIntPipe) assignmentId: number,
    @GetUser() user: AuthUser,
  ) {
    return this.coursesService.deleteAssignment(assignmentId, user);
  }
}
