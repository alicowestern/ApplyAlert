import { CanActivate, ExecutionContext, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthService } from './auth.service';

export interface AuthenticatedUser {
  id: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

const IS_PUBLIC = 'isPublic';

/** Marks a route as reachable without signing in. Everything else requires a session. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export function getBearerToken(req: Request): string | null {
  const match = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '');
  return match ? match[1] : null;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [context.getHandler(), context.getClass()])) {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request>();
    const token = getBearerToken(req);
    const userId = token ? await this.authService.validateToken(token) : null;
    if (!userId) {
      throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: 'Please sign in to continue' });
    }

    req.user = { id: userId };
    return true;
  }
}
