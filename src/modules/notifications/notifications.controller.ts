import { Controller, Get, Patch, Delete, Param, Query, ParseUUIDPipe, HttpCode, HttpStatus } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller({ path: 'notifications', version: '1' })
export class NotificationsController {
  constructor(private readonly svc: NotificationsService) {}

  /** GET /api/v1/notifications */
  @Get()
  findAll(
    @CurrentUser() user: JwtPayload,
    @Query('unread') unread?: string,
  ) {
    return this.svc.findAll(user.sub, unread === 'true');
  }

  /** PATCH /api/v1/notifications/:id/read */
  @Patch(':id/read')
  markRead(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.svc.markRead(user.sub, id);
  }

  /** PATCH /api/v1/notifications/read-all */
  @Patch('read-all')
  markAllRead(@CurrentUser() user: JwtPayload) {
    return this.svc.markAllRead(user.sub);
  }

  /** DELETE /api/v1/notifications/old */
  @Delete('old')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteOld(@CurrentUser() user: JwtPayload) {
    return this.svc.deleteOld(user.sub);
  }
}
