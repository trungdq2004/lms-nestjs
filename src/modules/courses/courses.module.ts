import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';
import { CategoriesController } from './categories.controller';
import { CategoriesService } from './categories.service';
import { Course } from './entities/course.entity';
import { Category } from './entities/category.entity';
import { Enrollment } from './entities/enrollment.entity';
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

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Course,
      Category,
      Enrollment,
      Lesson,
      LessonAttachment,
      LessonProgress,
      Assignment,
      Submission,
      Quiz,
      QuizAttempt,
      QuizQuestion,
    ]),
  ],
  controllers: [CoursesController, CategoriesController],
  providers: [CoursesService, CategoriesService],
  exports: [CoursesService, CategoriesService],
})
export class CoursesModule {}
