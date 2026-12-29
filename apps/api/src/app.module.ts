import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';
import { OpportunitiesModule } from './modules/opportunities/opportunities.module';
import { ImportsModule } from './modules/imports/imports.module';
import { ExtractionsModule } from './modules/extractions/extractions.module';
import { SiteModule } from './modules/site/site.module';
import { MailModule } from './mail/mail.module';
import { StorageModule } from './storage/storage.module';
import { PrismaModule } from './prisma/prisma.module';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { configuration } from './config/configuration';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: ['../../.env', '.env'],
    }),
    PrismaModule,
    StorageModule,
    MailModule,
    AuthModule,
    HealthModule,
    OpportunitiesModule,
    ImportsModule,
    ExtractionsModule,
    SiteModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(RequestIdMiddleware)
      .forRoutes('{*path}');
  }
}
