import { Module } from '@nestjs/common';
import { BoardsController } from './boards.controller';
import { BoardsService } from './boards.service';
import { ActivityModule } from '../activity/activity.module';
import { GatewayModule } from '../gateway/gateway.module';

@Module({
  imports: [ActivityModule, GatewayModule],
  controllers: [BoardsController],
  providers: [BoardsService],
  exports: [BoardsService],
})
export class BoardsModule {}
