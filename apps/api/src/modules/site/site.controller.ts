import { Controller, Get, Header, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Public } from '../auth/auth.guard';
import { HOME_PAGE, PRIVACY_PAGE } from './pages';

/** Web pages at / and /privacy, outside /api/v1. See app.setup.ts. */
@Public()
@ApiExcludeController()
@Controller({ version: VERSION_NEUTRAL })
export class SiteController {
  @Get()
  @Header('Content-Type', 'text/html; charset=utf-8')
  home(): string {
    return HOME_PAGE;
  }

  @Get('privacy')
  @Header('Content-Type', 'text/html; charset=utf-8')
  privacy(): string {
    return PRIVACY_PAGE;
  }
}
