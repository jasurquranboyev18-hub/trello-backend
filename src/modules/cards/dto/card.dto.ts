import {
  IsString,
  IsOptional,
  MaxLength,
  MinLength,
  IsUUID,
  IsNumber,
  IsBoolean,
  IsDateString,
  Min,
} from 'class-validator';

export class CreateCardDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @IsUUID()
  listId: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  position?: number;
}

export class UpdateCardDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @IsOptional()
  @IsBoolean()
  isArchived?: boolean;
}

export class MoveCardDto {
  /** Target list ID (can be same list or different list) */
  @IsUUID()
  listId: string;

  /**
   * Target position (float).
   * Client calculates: midpoint between surrounding cards.
   */
  @IsNumber()
  @Min(0)
  position: number;
}

export class AssignCardDto {
  @IsUUID()
  userId: string;
}

export class CardFilterDto {
  /**
   * listId is extracted separately by the controller via @Query('listId'),
   * but must also be declared here so forbidNonWhitelisted does not
   * throw a 400 when it appears in the query string alongside filter params.
   */
  @IsOptional()
  @IsUUID()
  listId?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsDateString()
  dueBefore?: string;

  @IsOptional()
  @IsDateString()
  dueAfter?: string;
}
