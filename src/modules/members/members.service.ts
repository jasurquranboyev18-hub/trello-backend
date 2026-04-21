import {
  Injectable, NotFoundException, ForbiddenException, ConflictException, BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { BoardGateway } from '../gateway/board.gateway';
import { NotificationType, BoardMemberRole } from '@prisma/client';

@Injectable()
export class MembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly gateway: BoardGateway,
  ) {}

  async getMembers(userId: string, boardId: string) {
    await this.assertAccess(userId, boardId);
    const [board, members] = await Promise.all([
      this.prisma.board.findUnique({
        where: { id: boardId },
        select: { owner: { select: { id: true, email: true, firstName: true, lastName: true, avatar: true } } },
      }),
      this.prisma.boardMember.findMany({
        where: { boardId },
        include: { user: { select: { id: true, email: true, firstName: true, lastName: true, avatar: true } } },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    return { owner: board?.owner, members };
  }

  async inviteMember(inviterId: string, boardId: string, email: string, role: BoardMemberRole = BoardMemberRole.MEMBER) {
    await this.assertOwnerOrAdmin(inviterId, boardId);

    const board = await this.prisma.board.findUnique({
      where: { id: boardId },
      select: { title: true, ownerId: true, isArchived: true },
    });
    if (!board) throw new NotFoundException('Board not found');
    // BE-08 fixed: cannot invite to archived board
    if (board.isArchived) throw new BadRequestException('Cannot invite members to an archived board');

    const invitee = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: { id: true, email: true, firstName: true },
    });
    if (!invitee) throw new NotFoundException('No user found with that email');
    if (invitee.id === board.ownerId) throw new ConflictException('User is already the board owner');

    const existing = await this.prisma.boardMember.findUnique({
      where: { boardId_userId: { boardId, userId: invitee.id } },
    });
    if (existing) throw new ConflictException('User is already a member of this board');

    const member = await this.prisma.boardMember.create({
      data: { boardId, userId: invitee.id, role },
      include: { user: { select: { id: true, email: true, firstName: true, lastName: true, avatar: true } } },
    });

    const inviter = await this.prisma.user.findUnique({
      where: { id: inviterId }, select: { firstName: true, email: true },
    });

    // BE-13 fixed: wrap notification + socket emit in try-catch
    try {
      await this.notifications.create({
        type: NotificationType.BOARD_INVITE,
        title: 'Board invitation',
        body: `${inviter?.firstName || inviter?.email} invited you to "${board.title}"`,
        userId: invitee.id,
        meta: { boardId, boardTitle: board.title },
      });
      this.gateway.emitBoardUpdate(boardId, 'member:joined', { member: member.user, role: member.role });
    } catch { /* notification failure should not break the invite */ }

    return member;
  }

  async updateRole(ownerId: string, boardId: string, memberId: string, role: BoardMemberRole) {
    await this.assertOwnerOrAdmin(ownerId, boardId);
    const member = await this.prisma.boardMember.findUnique({
      where: { boardId_userId: { boardId, userId: memberId } },
    });
    if (!member) throw new NotFoundException('Member not found');
    return this.prisma.boardMember.update({
      where: { boardId_userId: { boardId, userId: memberId } },
      data: { role },
      include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } },
    });
  }

  async removeMember(requesterId: string, boardId: string, memberId: string) {
    await this.assertOwnerOrAdmin(requesterId, boardId);
    await this.prisma.boardMember.deleteMany({ where: { boardId, userId: memberId } });
    try { this.gateway.emitBoardUpdate(boardId, 'member:removed', { userId: memberId }); } catch {}
  }

  async leaveBoard(userId: string, boardId: string) {
    const board = await this.prisma.board.findUnique({ where: { id: boardId }, select: { ownerId: true } });
    if (!board) throw new NotFoundException('Board not found');
    if (board.ownerId === userId) throw new ForbiddenException('Owner cannot leave — transfer ownership first');
    await this.prisma.boardMember.deleteMany({ where: { boardId, userId } });
    try { this.gateway.emitBoardUpdate(boardId, 'member:left', { userId }); } catch {}
  }

  // ── BE-05 fixed: VIEWER role cannot write ──────────────────────────
  async assertAccess(userId: string, boardId: string) {
    const board = await this.prisma.board.findUnique({
      where: { id: boardId }, select: { ownerId: true },
    });
    if (!board) throw new NotFoundException('Board not found');
    if (board.ownerId === userId) return 'OWNER';

    const member = await this.prisma.boardMember.findUnique({
      where: { boardId_userId: { boardId, userId } },
    });
    if (!member) throw new ForbiddenException('You are not a member of this board');
    return member.role;
  }

  async assertOwnerOrAdmin(userId: string, boardId: string) {
    const board = await this.prisma.board.findUnique({
      where: { id: boardId }, select: { ownerId: true },
    });
    if (!board) throw new NotFoundException('Board not found');
    if (board.ownerId === userId) return;
    const member = await this.prisma.boardMember.findUnique({
      where: { boardId_userId: { boardId, userId } },
    });
    if (!member || member.role === BoardMemberRole.MEMBER || member.role === BoardMemberRole.VIEWER)
      throw new ForbiddenException('Only board owner or admin can do this');
  }
}
