import {
  IsString,
  IsOptional,
  IsNumber,
  IsEnum,
  IsInt,
  IsBoolean,
  IsDateString,
} from 'class-validator';

export class CreateLessonDto {
  @IsNumber()
  weekId: number;

  @IsOptional()
  @IsEnum(['video', 'document', 'quiz'])
  contentType?: string;

  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  videoUrl?: string;

  @IsOptional()
  @IsString()
  documentUrl?: string;

  @IsOptional()
  @IsString()
  documentFilename?: string;

  @IsOptional()
  @IsString()
  documentFileType?: string;

  @IsOptional()
  @IsNumber()
  documentFileSize?: number;

  @IsOptional()
  @IsInt()
  orderIndex?: number;

  @IsOptional()
  @IsEnum(['archived', 'draft', 'published'])
  status?: string;

  @IsOptional()
  @IsDateString()
  visibleFrom?: string | null;

  @IsOptional()
  @IsDateString()
  visibleTo?: string | null;
}

export class UpdateLessonDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  videoUrl?: string;

  @IsOptional()
  @IsString()
  documentUrl?: string;

  @IsOptional()
  @IsString()
  documentFilename?: string;

  @IsOptional()
  @IsString()
  documentFileType?: string;

  @IsOptional()
  @IsNumber()
  documentFileSize?: number;

  @IsOptional()
  @IsEnum(['video', 'document', 'quiz'])
  contentType?: string;

  @IsOptional()
  @IsNumber()
  weekId?: number;

  @IsOptional()
  @IsInt()
  orderIndex?: number;

  @IsOptional()
  @IsEnum(['archived', 'draft', 'published'])
  status?: string;

  @IsOptional()
  @IsDateString()
  visibleFrom?: string | null;

  @IsOptional()
  @IsDateString()
  visibleTo?: string | null;
}

export class CreateAttachmentDto {
  @IsString()
  filename: string;

  @IsString()
  fileUrl: string;

  @IsOptional()
  @IsString()
  fileType?: string;

  @IsOptional()
  @IsNumber()
  fileSize?: number;
}
