import { Module } from '@nestjs/common';
import { CardsController } from './cards.controller';
import { CardsService } from './cards.service';
import { ActivityModule } from '../activity/activity.module';
import { ListsModule } from '../lists/lists.module';
import { GatewayModule } from '../gateway/gateway.module';

@Module({
  imports: [ActivityModule, ListsModule, GatewayModule],
  controllers: [CardsController],
  providers: [CardsService],
  exports: [CardsService],
})
export class CardsModule {}
