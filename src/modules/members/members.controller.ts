import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, ParseUUIDPipe, HttpCode, HttpStatus,
} from '@nestjs/common';
import { MembersService } from './members.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { IsEmail, IsEnum, IsOptional } from 'class-validator';
import { BoardMemberRole } from '@prisma/client';

class InviteMemberDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @IsEnum(BoardMemberRole)
  role?: BoardMemberRole;
}

class UpdateRoleDto {
  @IsEnum(BoardMemberRole)
  role: BoardMemberRole;
}

@Controller({ path: 'boards/:boardId/members', version: '1' })
export class MembersController {
  constructor(private readonly svc: MembersService) {}

  /** GET /api/v1/boards/:boardId/members */
  @Get()
  getMembers(
    @CurrentUser() user: JwtPayload,
    @Param('boardId', ParseUUIDPipe) boardId: string,
  ) {
    return this.svc.getMembers(user.sub, boardId);
  }

  /** POST /api/v1/boards/:boardId/members */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  invite(
    @CurrentUser() user: JwtPayload,
    @Param('boardId', ParseUUIDPipe) boardId: string,
    @Body() dto: InviteMemberDto,
  ) {
    return this.svc.inviteMember(user.sub, boardId, dto.email, dto.role);
  }

  /**
   * DELETE /api/v1/boards/:boardId/members/leave
   * ⚠️ MUST be declared BEFORE :userId route so NestJS doesn't treat
   *    "leave" as a UUID param value.
   */
  @Delete('leave')
  @HttpCode(HttpStatus.NO_CONTENT)
  leave(
    @CurrentUser() user: JwtPayload,
    @Param('boardId', ParseUUIDPipe) boardId: string,
  ) {
    return this.svc.leaveBoard(user.sub, boardId);
  }

  /** PATCH /api/v1/boards/:boardId/members/:userId */
  @Patch(':userId')
  updateRole(
    @CurrentUser() user: JwtPayload,
    @Param('boardId', ParseUUIDPipe) boardId: string,
    @Param('userId', ParseUUIDPipe) memberId: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.svc.updateRole(user.sub, boardId, memberId, dto.role);
  }

  /** DELETE /api/v1/boards/:boardId/members/:userId */
  @Delete(':userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentUser() user: JwtPayload,
    @Param('boardId', ParseUUIDPipe) boardId: string,
    @Param('userId', ParseUUIDPipe) memberId: string,
  ) {
    return this.svc.removeMember(user.sub, boardId, memberId);
  }
}
