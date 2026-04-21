import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ActivityService } from '../activity/activity.service';
import { ListsService } from '../lists/lists.service';
import { BoardGateway } from '../gateway/board.gateway';
import {
  CreateCardDto, UpdateCardDto, MoveCardDto,
  AssignCardDto, CardFilterDto,
} from './dto/card.dto';
import { ActivityAction, EntityType } from '@prisma/client';

@Injectable()
export class CardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly listsService: ListsService,
    private readonly gateway: BoardGateway,   // ✅ Bug #4 — injected
  ) {}

  private get cardInclude() {
    return {
      assignees: {
        include: {
          user: { select: { id: true, email: true, firstName: true, lastName: true, avatar: true } },
        },
      },
      attachments: {
        select: { id: true, originalName: true, url: true, mimeType: true, size: true },
      },
      list: { select: { id: true, title: true, boardId: true } },
    };
  }

  // ── Create ──────────────────────────────────────────────────────────
  async create(userId: string, dto: CreateCardDto) {
    const list = await this.listsService.assertListAccess(userId, dto.listId);

    let position = dto.position;
    if (position === undefined) {
      const last = await this.prisma.card.findFirst({
        where: { listId: dto.listId, isArchived: false },
        orderBy: { position: 'desc' },
        select: { position: true },
      });
      position = last ? last.position + 1000 : 1000;
    }

    const card = await this.prisma.card.create({
      data: {
        title: dto.title,
        description: dto.description,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        position,
        listId: dto.listId,
      },
      include: this.cardInclude,
    });

    await this.activity.log({
      action: ActivityAction.CREATED, entityType: EntityType.CARD,
      entityId: card.id, userId, boardId: list.boardId,
      listId: dto.listId, cardId: card.id, meta: { title: card.title },
    });

    // ✅ Bug #4 fixed — emit real-time
    this.gateway.emitBoardUpdate(list.boardId, 'card:created', card);

    return card;
  }

  // ── Find one ────────────────────────────────────────────────────────
  async findOne(userId: string, cardId: string) {
    const card = await this.prisma.card.findUnique({
      where: { id: cardId },
      include: {
        ...this.cardInclude,
        list: {
          select: {
            id: true, title: true, boardId: true,
            board: { select: { ownerId: true } },
          },
        },
      },
    });
    if (!card) throw new NotFoundException('Card not found');
    await this.listsService.assertListAccess(userId, card.listId);
    return card;
  }

  // ── Find by list ────────────────────────────────────────────────────
  async findByList(userId: string, listId: string, filter: CardFilterDto) {
    await this.listsService.assertListAccess(userId, listId);

    return this.prisma.card.findMany({
      where: {
        listId,
        isArchived: false,
        ...(filter.search && { title: { contains: filter.search, mode: 'insensitive' } }),
        ...(filter.dueBefore && { dueDate: { lte: new Date(filter.dueBefore) } }),
        ...(filter.dueAfter  && { dueDate: { gte: new Date(filter.dueAfter)  } }),
      },
      include: this.cardInclude,
      orderBy: { position: 'asc' },
    });
  }

  // ── Update ──────────────────────────────────────────────────────────
  async update(userId: string, cardId: string, dto: UpdateCardDto) {
    const card = await this.assertCardById(userId, cardId);

    const updated = await this.prisma.card.update({
      where: { id: cardId },
      data: {
        ...(dto.title       !== undefined && { title: dto.title }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.dueDate     !== undefined && { dueDate: dto.dueDate ? new Date(dto.dueDate) : null }),
        ...(dto.isArchived  !== undefined && { isArchived: dto.isArchived }),
      },
      include: this.cardInclude,
    });

    await this.activity.log({
      action: dto.isArchived ? ActivityAction.ARCHIVED : ActivityAction.UPDATED,
      entityType: EntityType.CARD, entityId: cardId,
      userId, boardId: card.list.boardId, listId: card.listId,
      cardId, meta: { changes: dto },
    });

    this.gateway.emitBoardUpdate(card.list.boardId, 'card:updated', updated);

    return updated;
  }

  // ── Move ────────────────────────────────────────────────────────────
  async move(userId: string, cardId: string, dto: MoveCardDto) {
    const card = await this.assertCardById(userId, cardId);
    const targetList = await this.listsService.assertListAccess(userId, dto.listId);

    if (targetList.boardId !== card.list.boardId) {
      throw new ForbiddenException('Cannot move card to a different board');
    }

    const oldListId = card.listId;

    await this.prisma.card.update({
      where: { id: cardId },
      data: { listId: dto.listId, position: dto.position },
    });

    await this.rebalanceIfNeeded(dto.listId);

    await this.activity.log({
      action: ActivityAction.MOVED, entityType: EntityType.CARD,
      entityId: cardId, userId, boardId: card.list.boardId,
      listId: dto.listId, cardId,
      meta: { fromListId: oldListId, toListId: dto.listId, newPosition: dto.position },
    });

    const moved = await this.prisma.card.findUnique({
      where: { id: cardId }, include: this.cardInclude,
    });

    this.gateway.emitBoardUpdate(card.list.boardId, 'card:moved', moved);

    return moved;
  }

  // ── Delete ──────────────────────────────────────────────────────────
  async remove(userId: string, cardId: string) {
    const card = await this.assertCardById(userId, cardId);

    await this.prisma.card.delete({ where: { id: cardId } });

    await this.activity.log({
      action: ActivityAction.DELETED, entityType: EntityType.CARD,
      entityId: cardId, userId, boardId: card.list.boardId,
      listId: card.listId, meta: { title: card.title },
    });

    this.gateway.emitBoardUpdate(card.list.boardId, 'card:deleted', { cardId, listId: card.listId });
  }

  // ── Assign ──────────────────────────────────────────────────────────
  async assign(userId: string, cardId: string, dto: AssignCardDto) {
    const card = await this.assertCardById(userId, cardId);

    await this.prisma.cardAssignee.upsert({
      where: { cardId_userId: { cardId, userId: dto.userId } },
      create: { cardId, userId: dto.userId },
      update: {},
    });

    await this.activity.log({
      action: ActivityAction.ASSIGNED, entityType: EntityType.CARD,
      entityId: cardId, userId, boardId: card.list.boardId,
      listId: card.listId, cardId, meta: { assignedUserId: dto.userId },
    });

    const updated = await this.findOne(userId, cardId);
    this.gateway.emitBoardUpdate(card.list.boardId, 'card:updated', updated);
    return updated;
  }

  // ── Unassign ─────────────────────────────────────────────────────────
  async unassign(userId: string, cardId: string, assigneeId: string) {
    const card = await this.assertCardById(userId, cardId);

    await this.prisma.cardAssignee.deleteMany({ where: { cardId, userId: assigneeId } });

    await this.activity.log({
      action: ActivityAction.UNASSIGNED, entityType: EntityType.CARD,
      entityId: cardId, userId, boardId: card.list.boardId,
      listId: card.listId, cardId, meta: { unassignedUserId: assigneeId },
    });

    const updated = await this.findOne(userId, cardId);
    this.gateway.emitBoardUpdate(card.list.boardId, 'card:updated', updated);
    return updated;
  }

  // ── Activity ─────────────────────────────────────────────────────────
  async getActivity(userId: string, cardId: string, page: number, limit: number) {
    await this.assertCardById(userId, cardId);
    return this.activity.getCardActivity(cardId, page, limit);
  }

  // ── Private helpers ──────────────────────────────────────────────────
  private async assertCardById(userId: string, cardId: string) {
    const card = await this.prisma.card.findUnique({
      where: { id: cardId },
      include: {
        list: {
          select: {
            id: true, boardId: true,
            board: { select: { ownerId: true } },
          },
        },
      },
    });
    if (!card) throw new NotFoundException('Card not found');
    // verify access via board membership
    await this.listsService.assertListAccess(userId, card.listId);
    return card;
  }

  private async rebalanceIfNeeded(listId: string): Promise<void> {
    const cards = await this.prisma.card.findMany({
      where: { listId, isArchived: false },
      orderBy: { position: 'asc' },
      select: { id: true, position: true },
    });

    const needsRebalance = cards.some((c, i) =>
      i > 0 && cards[i].position - cards[i - 1].position < 1,
    );
    if (!needsRebalance) return;

    await this.prisma.$transaction(
      cards.map((card, i) =>
        this.prisma.card.update({
          where: { id: card.id },
          data: { position: (i + 1) * 1000 },
        }),
      ),
    );
  }
}
