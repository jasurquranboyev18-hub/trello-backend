import {
  IsString,
  IsOptional,
  MaxLength,
  MinLength,
  IsUUID,
  IsNumber,
  IsBoolean,
  Min,
} from 'class-validator';

export class CreateListDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  title: string;

  @IsUUID()
  boardId: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  position?: number;
}

export class UpdateListDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  title?: string;

  @IsOptional()
  @IsBoolean()
  isArchived?: boolean;
}

export class MoveListDto {
  /** Target position (float). Client calculates: avg of neighbours. */
  @IsNumber()
  @Min(0)
  position: number;
}
