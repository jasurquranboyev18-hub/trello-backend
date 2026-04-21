import { Module } from '@nestjs/common';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';

// MulterModule is NOT needed separately — FileInterceptor from
// @nestjs/platform-express works out of the box with memoryStorage
@Module({
  controllers: [UploadController],
  providers: [UploadService],
  exports: [UploadService],
})
export class UploadModule {}
