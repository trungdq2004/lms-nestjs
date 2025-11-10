import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MulterModule } from '@nestjs/platform-express';
import { UsersModule } from './modules/users/users.module';
import { User } from './modules/users/entities/users.entity';
import { Major } from './modules/users/entities/major.entity';
import { StudentProfile } from './modules/users/entities/student-profile.entity';
import { AuthModule } from './modules/auth/auth.module';
import { RolesModule } from './modules/roles/roles.module';
import { CoursesModule } from './modules/courses/courses.module';
import { Course } from './modules/courses/entities/course.entity';
import { CourseTeacher } from './modules/courses/entities/course-teacher.entity';
import { Enrollment } from './modules/courses/entities/enrollment.entity';
import { CourseWeek } from './modules/courses/entities/course-week.entity';
import {
  Lesson,
  LessonAttachment,
  LessonProgress,
  Assignment,
  Submission,
  Quiz,
  QuizAttempt,
  QuizQuestion,
} from './modules/courses/entities/course-detail.entities';
import { CourseQuiz } from './modules/courses/entities/course-quiz.entity';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    MulterModule.register({
      dest: './uploads',
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit
      },
      fileFilter: (req, file, cb) => {
        const allowedMimes = [
          'text/csv',
          'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ];

        if (allowedMimes.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(new Error('Chỉ hỗ trợ file CSV và XLSX'), false);
        }
      },
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get('DB_HOST'),
        port: configService.get('DB_PORT'),
        username: configService.get('DB_USERNAME'),
        password: configService.get('DB_PASSWORD'),
        database: configService.get('DB_DATABASE'),
        entities: [
          User,
          Major,
          StudentProfile,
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
        ],
        // Tránh thay đổi schema tự động để không đụng các enum/type đang được phụ thuộc trong DB
        synchronize: false,
        logging: configService.get('NODE_ENV') === 'development',
      }),
    }),
    UsersModule,
    AuthModule,
    RolesModule,
    CoursesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
