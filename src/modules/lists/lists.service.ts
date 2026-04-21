import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ActivityService } from '../activity/activity.service';
import { BoardsService } from '../boards/boards.service';
import { BoardGateway } from '../gateway/board.gateway';
import { CreateListDto, UpdateListDto, MoveListDto } from './dto/list.dto';
import { ActivityAction, EntityType } from '@prisma/client';

@Injectable()
export class ListsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly boardsService: BoardsService,
    private readonly gateway: BoardGateway,   // ✅ Bug #3 fixed — properly injected
  ) {}

  // ── Create ──────────────────────────────────────────────────────────
  async create(userId: string, dto: CreateListDto) {
    // ✅ Bug #2 fixed — members (not just owner) can create lists
    await this.boardsService.assertBoardWriteAccess(userId, dto.boardId);

    let position = dto.position;
    if (position === undefined) {
      const last = await this.prisma.list.findFirst({
        where: { boardId: dto.boardId, isArchived: false },
        orderBy: { position: 'desc' },
        select: { position: true },
      });
      position = last ? last.position + 1000 : 1000;
    }

    const list = await this.prisma.list.create({
      data: { title: dto.title, boardId: dto.boardId, position },
      include: { _count: { select: { cards: true } } },
    });

    await this.activity.log({
      action: ActivityAction.CREATED, entityType: EntityType.LIST,
      entityId: list.id, userId, boardId: dto.boardId, listId: list.id,
      meta: { title: list.title },
    });

    // ✅ Bug #5 fixed — emit real-time event
    this.gateway.emitBoardUpdate(dto.boardId, 'list:created', list);

    return list;
  }

  // ── Find all lists for a board ──────────────────────────────────────
  async findByBoard(userId: string, boardId: string) {
    // ✅ members can view lists too
    await this.boardsService.assertBoardAccess(userId, boardId);

    return this.prisma.list.findMany({
      where: { boardId, isArchived: false },
      orderBy: { position: 'asc' },
      include: { _count: { select: { cards: true } } },
    });
  }

  // ── Update ──────────────────────────────────────────────────────────
  async update(userId: string, listId: string, dto: UpdateListDto) {
    const list = await this.assertListAccess(userId, listId);

    const updated = await this.prisma.list.update({
      where: { id: listId },
      data: {
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.isArchived !== undefined && { isArchived: dto.isArchived }),
      },
    });

    await this.activity.log({
      action: dto.isArchived ? ActivityAction.ARCHIVED : ActivityAction.UPDATED,
      entityType: EntityType.LIST, entityId: listId,
      userId, boardId: list.boardId, listId, meta: { changes: dto },
    });

    // ✅ real-time
    this.gateway.emitBoardUpdate(list.boardId, 'list:updated', updated);

    return updated;
  }

  // ── Move (drag-and-drop) ─────────────────────────────────────────────
  async move(userId: string, listId: string, dto: MoveListDto) {
    const list = await this.assertListAccess(userId, listId);

    await this.prisma.list.update({
      where: { id: listId },
      data: { position: dto.position },
    });

    await this.rebalanceIfNeeded(list.boardId);

    await this.activity.log({
      action: ActivityAction.MOVED, entityType: EntityType.LIST,
      entityId: listId, userId, boardId: list.boardId, listId,
      meta: { newPosition: dto.position },
    });

    // ✅ real-time
    this.gateway.emitBoardUpdate(list.boardId, 'list:moved', { listId, position: dto.position });

    return this.prisma.list.findUnique({ where: { id: listId } });
  }

  // ── Delete ──────────────────────────────────────────────────────────
  async remove(userId: string, listId: string) {
    const list = await this.assertListAccess(userId, listId);

    await this.prisma.list.delete({ where: { id: listId } });

    await this.activity.log({
      action: ActivityAction.DELETED, entityType: EntityType.LIST,
      entityId: listId, userId, boardId: list.boardId,
      meta: { title: list.title },
    });

    // ✅ real-time
    this.gateway.emitBoardUpdate(list.boardId, 'list:deleted', { listId });
  }

  // ── Helpers ──────────────────────────────────────────────────────────
  async assertListAccess(userId: string, listId: string) {
    const list = await this.prisma.list.findUnique({
      where: { id: listId },
      include: { board: { select: { ownerId: true, id: true } } },
    });
    if (!list) throw new NotFoundException('List not found');

    // owner OR board member
    await this.boardsService.assertBoardAccess(userId, list.boardId);
    return list;
  }

  private async rebalanceIfNeeded(boardId: string): Promise<void> {
    const lists = await this.prisma.list.findMany({
      where: { boardId, isArchived: false },
      orderBy: { position: 'asc' },
      select: { id: true, position: true },
    });

    const needsRebalance = lists.some((l, i) =>
      i > 0 && lists[i].position - lists[i - 1].position < 1,
    );
    if (!needsRebalance) return;

    await this.prisma.$transaction(
      lists.map((list, i) =>
        this.prisma.list.update({
          where: { id: list.id },
          data: { position: (i + 1) * 1000 },
        }),
      ),
    );
  }
}
