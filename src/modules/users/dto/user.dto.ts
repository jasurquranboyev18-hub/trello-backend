import { IsString, IsOptional, MaxLength, IsEmail } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  lastName?: string;

  @IsOptional()
  @IsEmail()
  email?: string;
}

export class UserResponseDto {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  avatar: string | null;   // ✅ Bug #1 fixed
  role: string;
  createdAt: Date;
  updatedAt: Date;

  constructor(user: any) {
    this.id        = user.id;
    this.email     = user.email;
    this.firstName = user.firstName;
    this.lastName  = user.lastName;
    this.avatar    = user.avatar ?? null;
    this.role      = user.role;
    this.createdAt = user.createdAt;
    this.updatedAt = user.updatedAt;
  }
}
