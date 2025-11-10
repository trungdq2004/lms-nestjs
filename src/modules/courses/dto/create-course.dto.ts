import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  IsEnum,
  IsArray,
  ValidateNested,
  IsBoolean,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { CourseStatus } from '../entities/course.entity';

export class TeacherAssignmentDto {
  @Transform(({ value }) => parseInt(value))
  @IsInt()
  teacherId: number;

  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  @IsOptional()
  isPrimary?: boolean;
}

export class CreateCourseDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TeacherAssignmentDto)
  @IsOptional()
  teachers?: TeacherAssignmentDto[];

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
