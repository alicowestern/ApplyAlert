import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AccountService } from './account.service';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { SocialLoginService } from './social-login.service';

@Module({
  imports: [ThrottlerModule.forRoot([{ limit: 300, ttl: 60_000 }])],
  controllers: [AuthController],
  providers: [
    AuthService,
    AccountService,
    SocialLoginService,
    // Order matters: rate limiting runs before the session lookup
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AuthModule {}
