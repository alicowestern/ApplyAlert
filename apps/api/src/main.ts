import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  if (process.env.CORS_ORIGIN) app.enableCors({ origin: process.env.CORS_ORIGIN.split(',') });
  configureApp(app);
  app.enableShutdownHooks(); // Finish requests and close the database on SIGTERM

  const port = process.env.PORT || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('ApplyAlert API')
      .setDescription('ApplyAlert backend API for opportunity management and tracking')
      .setVersion('1.0')
      .addBearerAuth()
      .addSecurityRequirements('bearer')
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
    console.log(`OpenAPI documentation: http://localhost:${port}/api/docs`);
  }

  await app.listen(port);
  console.log(`ApplyAlert API is running on port ${port}. Check it: http://localhost:${port}/api/v1/health`);
}
bootstrap();
