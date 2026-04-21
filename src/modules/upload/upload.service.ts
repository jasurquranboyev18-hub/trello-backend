import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import * as fs from 'fs';
import * as fsPromises from 'fs/promises';
import * as path from 'path';

const UPLOAD_DIR  = path.join(process.cwd(), 'uploads');
const MAX_SIZE    = 10 * 1024 * 1024; // 10MB
const ALLOWED_MIME = [
  'image/jpeg','image/png','image/gif','image/webp',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
];

@Injectable()
export class UploadService {
  constructor(private readonly prisma: PrismaService) {
    ['avatars','cards','attachments'].forEach((dir) => {
      const p = path.join(UPLOAD_DIR, dir);
      if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
    });
  }

  async uploadAvatar(userId: string, file: Express.Multer.File): Promise<string> {
    this.validateImage(file);
    const ext      = path.extname(file.originalname);
    const filename = `avatar_${userId}_${Date.now()}${ext}`;
    const dest     = path.join(UPLOAD_DIR, 'avatars', filename);

    // BE-12 fixed: async write — does not block event loop
    await fsPromises.writeFile(dest, file.buffer);

    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { avatar: true } });
    if (user?.avatar) await this.deleteFileAsync(user.avatar);

    const url = `/uploads/avatars/${filename}`;
    await this.prisma.user.update({ where: { id: userId }, data: { avatar: url } });
    return url;
  }

  async uploadAttachment(userId: string, cardId: string, file: Express.Multer.File) {
    if (!ALLOWED_MIME.includes(file.mimetype))
      throw new BadRequestException(`File type not allowed: ${file.mimetype}`);
    if (file.size > MAX_SIZE)
      throw new BadRequestException('File too large (max 10MB)');

    const ext      = path.extname(file.originalname);
    const filename = `att_${cardId}_${Date.now()}${ext}`;
    const dest     = path.join(UPLOAD_DIR, 'attachments', filename);

    await fsPromises.writeFile(dest, file.buffer); // async
    const url = `/uploads/attachments/${filename}`;

    return this.prisma.attachment.create({
      data: { filename, originalName: file.originalname, mimeType: file.mimetype, size: file.size, url, cardId, uploadedById: userId },
    });
  }

  async uploadCardCover(userId: string, cardId: string, file: Express.Multer.File): Promise<string> {
    this.validateImage(file);
    const ext      = path.extname(file.originalname);
    const filename = `cover_${cardId}_${Date.now()}${ext}`;
    const dest     = path.join(UPLOAD_DIR, 'cards', filename);

    await fsPromises.writeFile(dest, file.buffer); // async
    const url = `/uploads/cards/${filename}`;

    await this.prisma.card.update({ where: { id: cardId }, data: { coverImage: url } });
    return url;
  }

  async getAttachments(cardId: string) {
    return this.prisma.attachment.findMany({ where: { cardId }, orderBy: { createdAt: 'desc' } });
  }

  async deleteAttachment(userId: string, attachmentId: string) {
    const att = await this.prisma.attachment.findUnique({ where: { id: attachmentId } });
    if (!att) throw new NotFoundException('Attachment not found');
    await this.deleteFileAsync(att.url);
    await this.prisma.attachment.delete({ where: { id: attachmentId } });
  }

  private validateImage(file: Express.Multer.File) {
    if (!file.mimetype.startsWith('image/'))
      throw new BadRequestException('Only image files are allowed');
    if (file.size > MAX_SIZE)
      throw new BadRequestException('Image too large (max 10MB)');
  }

  private async deleteFileAsync(url: string) {
    try {
      const filePath = path.join(process.cwd(), url);
      await fsPromises.unlink(filePath);
    } catch { /* file may not exist — ignore */ }
  }
}
