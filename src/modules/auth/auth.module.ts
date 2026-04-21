import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAccessStrategy } from './strategies/jwt-access.strategy';
import { JwtRefreshStrategy } from './strategies/jwt-refresh.strategy';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({}), // secrets injected per signAsync call
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtAccessStrategy,
    JwtRefreshStrategy,
    // NOTE: JwtAuthGuard and RolesGuard are registered as APP_GUARD
    // in AppModule so that ThrottlerGuard runs FIRST in the chain:
    //   ThrottlerGuard → JwtAuthGuard → RolesGuard
  ],
  exports: [AuthService],
})
export class AuthModule {}
