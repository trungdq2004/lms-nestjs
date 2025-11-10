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
import { JwtAuthGuard } from '../auth/guards';
import { GetUser } from '../auth/decorators';
import type { AuthUser } from '../auth/interfaces/user.interface';
import { CreateQuizDto } from './dto/quiz.dto';

@Controller('quizzes')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class QuizzesController {
  constructor(private readonly coursesService: CoursesService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  createQuiz(@Body() createQuizDto: CreateQuizDto, @GetUser() user: AuthUser) {
    return this.coursesService.createStandaloneQuiz(createQuizDto, user);
  }

  @UseGuards(JwtAuthGuard)
  @Get()
  getQuizzes(@Query('courseId') courseId?: string, @GetUser() user?: AuthUser) {
    // Nếu có courseId, lấy quiz của course đó
    if (courseId) {
      return this.coursesService.getCourseQuizzes(parseInt(courseId), user!);
    }
    // Nếu không, trả về các quiz thuộc các khóa học của giáo viên hiện tại
    return this.coursesService.getTeacherQuizzes(user!);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  getQuizById(
    @Param('id') id: string,
    @GetUser() user: AuthUser,
  ) {
    // Kiểm tra nếu là số thì dùng ID, nếu không thì dùng slug
    const numericId = parseInt(id, 10);
    if (!isNaN(numericId) && numericId.toString() === id) {
      return this.coursesService.getQuizById(numericId, user);
    }
    return this.coursesService.getQuizBySlug(id, user);
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id')
  async updateQuiz(
    @Param('id') id: string,
    @Body() updateQuizDto: Partial<CreateQuizDto>,
    @GetUser() user: AuthUser,
  ) {
    // Kiểm tra nếu là số thì dùng ID, nếu không thì dùng slug
    const numericId = parseInt(id, 10);
    const quizId =
      !isNaN(numericId) && numericId.toString() === id
        ? numericId
        : (await this.coursesService.getQuizBySlug(id, user)).quizId;
    return this.coursesService.updateQuiz(quizId, updateQuizDto, user);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async deleteQuiz(@Param('id') id: string, @GetUser() user: AuthUser) {
    // Kiểm tra nếu là số thì dùng ID, nếu không thì dùng slug
    const numericId = parseInt(id, 10);
    const quizId =
      !isNaN(numericId) && numericId.toString() === id
        ? numericId
        : (await this.coursesService.getQuizBySlug(id, user)).quizId;
    return this.coursesService.deleteQuiz(quizId, user);
  }
}
