import {
  Controller,
  Get,
  Post,
  Put,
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
import { UserRole } from '../../common/enums/roles.enum';

@Controller('courses')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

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
  findOne(@Param('id', ParseIntPipe) id: number, @GetUser() user: AuthUser) {
    return this.coursesService.findOne(id, user);
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@Body() createCourseDto: CreateCourseDto, @GetUser() user: AuthUser) {
    // Tự động gán teacherId nếu user là teacher và chưa có teacherId
    if (user.role === UserRole.TEACHER && !createCourseDto.teacherId) {
      createCourseDto.teacherId = user.userId;
    }
    return this.coursesService.create(createCourseDto);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCourseDto: UpdateCourseDto,
    @GetUser() user: AuthUser,
  ) {
    return this.coursesService.update(id, updateCourseDto, user);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number, @GetUser() user: AuthUser) {
    return this.coursesService.remove(id, user);
  }

  // Manager-specific endpoints
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions(Permission.MANAGER_COURSES)
  @Get('manager/all')
  findAllForManager(@GetUser() user: AuthUser) {
    return this.coursesService.findAllForManager(user);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id/approve')
  approveCourse(
    @Param('id', ParseIntPipe) id: number,
    @GetUser() user: AuthUser,
  ) {
    return this.coursesService.approveCourse(id, user);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id/reject')
  rejectCourse(
    @Param('id', ParseIntPipe) id: number,
    @GetUser() user: AuthUser,
  ) {
    return this.coursesService.rejectCourse(id, user);
  }

  @UseGuards(JwtAuthGuard)
  @Get('manager/stats')
  getManagerCourseStats(@GetUser() user: AuthUser) {
    return this.coursesService.getManagerCourseStats(user);
  }

  // Course Detail Endpoints
  @UseGuards(JwtAuthGuard)
  @Get(':id/detail')
  getCourseDetail(
    @Param('id', ParseIntPipe) id: number,
    @GetUser() user: AuthUser,
  ): Promise<CourseDetailDto> {
    return this.coursesService.getCourseDetail(id, user);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/lessons')
  getCourseLessons(
    @Param('id', ParseIntPipe) id: number,
    @GetUser() user: AuthUser,
  ): Promise<LessonWithProgressDto[]> {
    return this.coursesService.getCourseLessons(id, user);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/assignments')
  getCourseAssignments(
    @Param('id', ParseIntPipe) id: number,
    @GetUser() user: AuthUser,
  ): Promise<AssignmentWithSubmissionDto[]> {
    return this.coursesService.getCourseAssignments(id, user);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/quizzes')
  getCourseQuizzes(
    @Param('id', ParseIntPipe) id: number,
    @GetUser() user: AuthUser,
  ): Promise<QuizWithAttemptDto[]> {
    return this.coursesService.getCourseQuizzes(id, user);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/progress')
  getCourseProgress(
    @Param('id', ParseIntPipe) id: number,
    @GetUser() user: AuthUser,
  ): Promise<CourseProgressDto> {
    return this.coursesService.getCourseProgress(id, user);
  }
}
