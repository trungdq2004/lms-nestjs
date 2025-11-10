import { ArrayNotEmpty, IsArray, IsInt } from 'class-validator';

export class ReorderWeeksDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsInt({ each: true })
  weekIds!: number[];
}
