import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { BoardGateway } from './board.gateway';

@Module({
  imports: [JwtModule.register({})],
  providers: [BoardGateway],
  exports: [BoardGateway],
})
export class GatewayModule {}
