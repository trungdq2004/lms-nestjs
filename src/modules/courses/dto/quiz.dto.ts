import {
  IsString,
  IsOptional,
  IsNumber,
  IsEnum,
  IsInt,
  IsBoolean,
  IsArray,
  ValidateNested,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';

export class QuizQuestionOptionDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
  text: string;

  @IsOptional()
  @IsString()
  image?: string;

  @IsOptional()
  @IsBoolean()
  isCorrect?: boolean;

  @IsOptional()
  @IsInt()
  order?: number;
}

export class CreateQuizQuestionDto {
  @IsString()
  questionText: string;

  @IsEnum(['multiple_choice', 'ordering', 'true_false', 'short_answer', 'essay'])
  questionType: 'multiple_choice' | 'ordering' | 'true_false' | 'short_answer' | 'essay';

  @IsOptional()
  @IsString()
  questionImage?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QuizQuestionOptionDto)
  options: QuizQuestionOptionDto[];

  @IsOptional()
  @IsString()
  correctAnswer?: string; // Cho short_answer và essay

  @IsOptional()
  @IsInt()
  @Min(0)
  points?: number;

  @IsOptional()
  @IsBoolean()
  required?: boolean;

  @IsInt()
  @Min(1)
  orderIndex: number;
}

export class CreateQuizDto {
  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsInt()
  courseId?: number;

  @IsOptional()
  @IsInt()
  weekId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  timeLimitMinutes?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxAttempts?: number;

  @IsInt()
  @Min(0)
  @Max(100)
  passingPercentage: number;

  @IsInt()
  @Min(1)
  pointsPerQuestion: number;

  @IsBoolean()
  shuffleQuestions: boolean;

  @IsBoolean()
  shuffleAnswers: boolean;

  @IsBoolean()
  showPoints: boolean;

  @IsBoolean()
  showAnswers: boolean;

  @IsEnum(['draft', 'published', 'archived'])
  status: 'draft' | 'published' | 'archived';

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateQuizQuestionDto)
  questions: CreateQuizQuestionDto[];
}

