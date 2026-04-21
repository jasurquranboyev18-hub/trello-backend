import {
  Controller, Post, Delete, Get, Param, ParseUUIDPipe,
  UseInterceptors, UploadedFile, HttpCode, HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { UploadService } from './upload.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

// BE-04 fixed: 10MB limit enforced at controller level too
const MAX_SIZE = 10 * 1024 * 1024;
const memStore = memoryStorage();
const multerOpts = { storage: memStore, limits: { fileSize: MAX_SIZE } };

@Controller({ version: '1' })
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  /** POST /api/v1/upload/avatar */
  @Post('upload/avatar')
  @UseInterceptors(FileInterceptor('file', { ...multerOpts, limits: { fileSize: 5 * 1024 * 1024 } }))
  uploadAvatar(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No file uploaded');
    return this.uploadService.uploadAvatar(user.sub, file).then((url) => ({ url }));
  }

  /** POST /api/v1/cards/:cardId/attachments */
  @Post('cards/:cardId/attachments')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('file', multerOpts))
  uploadAttachment(
    @CurrentUser() user: JwtPayload,
    @Param('cardId', ParseUUIDPipe) cardId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No file uploaded');
    return this.uploadService.uploadAttachment(user.sub, cardId, file);
  }

  /** POST /api/v1/cards/:cardId/cover */
  @Post('cards/:cardId/cover')
  @UseInterceptors(FileInterceptor('file', { ...multerOpts, limits: { fileSize: 5 * 1024 * 1024 } }))
  uploadCover(
    @CurrentUser() user: JwtPayload,
    @Param('cardId', ParseUUIDPipe) cardId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No file uploaded');
    return this.uploadService.uploadCardCover(user.sub, cardId, file).then((url) => ({ url }));
  }

  /** GET /api/v1/cards/:cardId/attachments */
  @Get('cards/:cardId/attachments')
  getAttachments(@Param('cardId', ParseUUIDPipe) cardId: string) {
    return this.uploadService.getAttachments(cardId);
  }

  /** DELETE /api/v1/attachments/:id */
  @Delete('attachments/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteAttachment(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.uploadService.deleteAttachment(user.sub, id);
  }
}
