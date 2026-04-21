import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { BoardGateway } from '../gateway/board.gateway';
import { NotificationType } from '@prisma/client';

interface CreateNotificationParams {
  type: NotificationType;
  title: string;
  body: string;
  userId: string;
  meta?: Record<string, unknown>;
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: BoardGateway,
  ) {}

  async create(params: CreateNotificationParams) {
    const notification = await this.prisma.notification.create({
      data: {
        type: params.type,
        title: params.title,
        body: params.body,
        userId: params.userId,
        meta: params.meta as any,
      },
    });

    // Push real-time to user
    this.gateway.emitToUser(params.userId, 'notification', notification);
    return notification;
  }

  async findAll(userId: string, onlyUnread = false) {
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId, ...(onlyUnread ? { isRead: false } : {}) },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.notification.count({ where: { userId, isRead: false } }),
    ]);
    return { items, unreadCount };
  }

  async markRead(userId: string, notificationId: string) {
    return this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true },
    });
  }

  async markAllRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }

  async deleteOld(userId: string) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return this.prisma.notification.deleteMany({
      where: { userId, isRead: true, createdAt: { lt: thirtyDaysAgo } },
    });
  }
}
