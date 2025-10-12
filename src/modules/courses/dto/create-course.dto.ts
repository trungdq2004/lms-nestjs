import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  IsEnum,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { CourseStatus } from '../entities/course.entity';

export class CreateCourseDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @Transform(({ value }) => (value ? parseInt(value) : undefined))
  @IsInt()
  @IsOptional()
  teacherId?: number;

  @Transform(({ value }) => (value ? parseInt(value) : undefined))
  @IsInt()
  @IsOptional()
  categoryId?: number;

  @IsString()
  @IsOptional()
  thumbnailUrl?: string;

  @IsEnum(CourseStatus, {
    message:
      'Trạng thái phải là một trong các giá trị: draft, published, closed',
  })
  @IsOptional()
  status?: CourseStatus;

  @IsString()
  @IsOptional()
  academicYear?: string;
}
