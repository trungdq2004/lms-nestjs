import {
  IsString,
  IsOptional,
  IsNumber,
  IsEnum,
  IsInt,
  IsDateString,
} from 'class-validator';

export class CreateAssignmentDto {
  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNumber()
  @IsInt()
  maxScore: number;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @IsNumber()
  @IsInt()
  weekId?: number;

  @IsOptional()
  @IsEnum(['draft', 'published', 'archived'])
  status?: string;
}

export class UpdateAssignmentDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNumber()
  @IsInt()
  maxScore?: number;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @IsNumber()
  @IsInt()
  weekId?: number;

  @IsOptional()
  @IsEnum(['draft', 'published', 'archived'])
  status?: string;
}

