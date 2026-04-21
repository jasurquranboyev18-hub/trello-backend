import {
  Injectable, NotFoundException, ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ActivityService } from '../activity/activity.service';
import { BoardGateway } from '../gateway/board.gateway';
import { CreateBoardDto, UpdateBoardDto, BoardFilterDto } from './dto/board.dto';
import { ActivityAction, EntityType } from '@prisma/client';
import { paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class BoardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly gateway: BoardGateway,
  ) {}

  async create(userId: string, dto: CreateBoardDto) {
    const board = await this.prisma.board.create({
      data: { title: dto.title, description: dto.description, color: dto.color, ownerId: userId },
      include: { owner: { select: { id: true, email: true, firstName: true, lastName: true, avatar: true } } },
    });
    await this.activity.log({
      action: ActivityAction.CREATED, entityType: EntityType.BOARD,
      entityId: board.id, userId, boardId: board.id, meta: { title: board.title },
    });
    return board;
  }

  async findAll(userId: string, filter: BoardFilterDto) {
    const page  = filter.page  ?? 1;
    const limit = filter.limit ?? 20;
    const skip  = (page - 1) * limit;

    const where: any = {
      AND: [
        { OR: [{ ownerId: userId }, { members: { some: { userId } } }] },
        ...(filter.includeArchived ? [] : [{ isArchived: false }]),
        ...(filter.search
          ? [{ title: { contains: filter.search, mode: 'insensitive' } }]
          : []),
      ],
    };

    const [boards, total] = await Promise.all([
      this.prisma.board.findMany({
        where,
        include: {
          owner: { select: { id: true, email: true, firstName: true, lastName: true, avatar: true } },
          _count: { select: { lists: true, members: true } },
        },
        orderBy: { updatedAt: 'desc' },
        skip, take: limit,
      }),
      this.prisma.board.count({ where }),
    ]);

    return paginate(boards, total, filter as any);
  }

  async findOne(userId: string, boardId: string) {
    const board = await this.prisma.board.findUnique({
      where: { id: boardId },
      include: {
        owner: { select: { id: true, email: true, firstName: true, lastName: true, avatar: true } },
        members: {
          include: {
            user: { select: { id: true, email: true, firstName: true, lastName: true, avatar: true } },
          },
        },
        lists: {
          where: { isArchived: false },
          orderBy: { position: 'asc' },
          include: {
            cards: {
              where: { isArchived: false },
              orderBy: { position: 'asc' },
              include: {
                assignees: {
                  include: {
                    user: { select: { id: true, email: true, firstName: true, lastName: true, avatar: true } },
                  },
                },
                attachments: {
                  select: { id: true, originalName: true, url: true, mimeType: true, size: true },
                },
              },
            },
          },
        },
        _count: { select: { lists: true, members: true } },
      },
    });

    if (!board) throw new NotFoundException('Board not found');
    await this.assertBoardAccess(userId, boardId);
    return board;
  }

  async update(userId: string, boardId: string, dto: UpdateBoardDto) {
    await this.assertBoardOwner(userId, boardId);

    const board = await this.prisma.board.update({
      where: { id: boardId },
      data: {
        ...(dto.title       !== undefined && { title: dto.title }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.color       !== undefined && { color: dto.color }),
        ...(dto.isArchived  !== undefined && { isArchived: dto.isArchived }),
      },
    });

    await this.activity.log({
      action: dto.isArchived ? ActivityAction.ARCHIVED : ActivityAction.UPDATED,
      entityType: EntityType.BOARD, entityId: boardId,
      userId, boardId, meta: { changes: dto },
    });

    this.gateway.emitBoardUpdate(boardId, 'board:updated', board);
    return board;
  }

  async remove(userId: string, boardId: string) {
    await this.assertBoardOwner(userId, boardId);
    await this.prisma.board.delete({ where: { id: boardId } });
    this.gateway.emitBoardUpdate(boardId, 'board:deleted', { boardId });
  }

  async getActivity(userId: string, boardId: string, page: number, limit: number) {
    await this.assertBoardAccess(userId, boardId);
    return this.activity.getBoardActivity(boardId, page, limit);
  }

  // ── Access helpers ────────────────────────────────────────────────────

  async assertBoardOwner(userId: string, boardId: string) {
    const board = await this.prisma.board.findUnique({
      where: { id: boardId }, select: { ownerId: true },
    });
    if (!board) throw new NotFoundException('Board not found');
    if (board.ownerId !== userId) throw new ForbiddenException('Only the board owner can do this');
    return board;
  }

  async assertBoardAccess(userId: string, boardId: string) {
    const board = await this.prisma.board.findUnique({
      where: { id: boardId },
      select: {
        ownerId: true,
        members: { where: { userId }, select: { userId: true } },
      },
    });
    if (!board) throw new NotFoundException('Board not found');
    if (board.ownerId !== userId && board.members.length === 0) {
      throw new ForbiddenException('You do not have access to this board');
    }
    return board;
  }

  async assertBoardWriteAccess(userId: string, boardId: string) {
    const board = await this.prisma.board.findUnique({
      where: { id: boardId },
      select: {
        ownerId: true,
        members: { where: { userId }, select: { role: true } },
      },
    });
    if (!board) throw new NotFoundException('Board not found');
    if (board.ownerId === userId) return;

    const member = board.members[0];
    if (!member) throw new ForbiddenException('You are not a member of this board');
    if (member.role === 'VIEWER') throw new ForbiddenException('Viewers cannot make changes to this board');
  }
}