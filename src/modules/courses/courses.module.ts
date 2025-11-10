import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';
import { FilesController } from './files.controller';
import { QuizzesController } from './quizzes.controller';
import { Course } from './entities/course.entity';
import { CourseTeacher } from './entities/course-teacher.entity';
import { Enrollment } from './entities/enrollment.entity';
import { CourseWeek } from './entities/course-week.entity';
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

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Course,
      CourseTeacher,
      Enrollment,
      CourseWeek,
      Lesson,
      LessonAttachment,
      LessonProgress,
      Assignment,
      Submission,
      Quiz,
      QuizAttempt,
      QuizQuestion,
      CourseQuiz,
    ]),
  ],
  controllers: [CoursesController, FilesController, QuizzesController],
  providers: [CoursesService],
  exports: [CoursesService],
})
export class CoursesModule {}
