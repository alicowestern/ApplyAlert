import { VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';

/** HTTP configuration shared by the server and the e2e tests. */
export function configureApp(app: NestExpressApplication): void {
  // Behind a reverse proxy, rate limits need the client's IP rather than the proxy's
  const proxyHops = Number(process.env.TRUST_PROXY_HOPS ?? 0);
  if (proxyHops > 0) app.set('trust proxy', proxyHops);

  app.use(helmet());
  app.useBodyParser('json', { limit: '1mb' }); // Pasted text may be 100,000 characters
  app.setGlobalPrefix('api', { exclude: ['/', 'privacy'] }); // SiteController
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalFilters(new AllExceptionsFilter());
}
