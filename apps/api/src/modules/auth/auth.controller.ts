import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type {
  ApiResponse,
  AuthProviders,
  AuthSession,
  AuthUser,
  EmailCredentialsDto,
  LinkedInExchangeDto,
} from '@applyalert/contracts';
import {
  LinkedInChallengeSchema,
  LinkedInExchangeSchema,
  LoginSchema,
  RegisterSchema,
} from '@applyalert/validation';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AuthenticatedUser, getBearerToken, Public } from './auth.guard';
import { AuthService } from './auth.service';
import { LinkedInService } from './linkedin.service';

/** Slows down password guessing: 10 attempts per minute per IP and route. */
const StrictLimit = () => Throttle({ default: { limit: 10, ttl: 60_000 } });

@ApiTags('auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly linkedIn: LinkedInService,
  ) {}

  @Public()
  @StrictLimit()
  @Post('register')
  @ApiOperation({ summary: 'Create an account with email and password' })
  async register(
    @Body(new ZodValidationPipe(RegisterSchema)) dto: EmailCredentialsDto,
  ): Promise<ApiResponse<AuthSession>> {
    return { success: true, data: await this.authService.register(dto), error: null };
  }

  @Public()
  @StrictLimit()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in with email and password' })
  async login(
    @Body(new ZodValidationPipe(LoginSchema)) dto: EmailCredentialsDto,
  ): Promise<ApiResponse<AuthSession>> {
    return { success: true, data: await this.authService.login(dto), error: null };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'End the current session' })
  async logout(@Req() req: Request): Promise<void> {
    await this.authService.logout(getBearerToken(req)!);
  }

  @Get('me')
  @ApiOperation({ summary: 'Get the signed-in user' })
  async me(@CurrentUser() user: AuthenticatedUser): Promise<ApiResponse<AuthUser>> {
    return { success: true, data: await this.authService.getUser(user.id), error: null };
  }

  @Public()
  @Get('providers')
  @ApiOperation({ summary: 'List optional sign-in methods' })
  providers(): ApiResponse<AuthProviders> {
    return { success: true, data: { linkedin: this.linkedIn.isConfigured() }, error: null };
  }

  @Public()
  @StrictLimit()
  @Get('linkedin/start')
  @ApiOperation({ summary: 'Redirect to LinkedIn' })
  async linkedInStart(
    @Query('challenge', new ZodValidationPipe(LinkedInChallengeSchema)) challenge: string,
    @Res() res: Response,
  ): Promise<void> {
    res.redirect(await this.linkedIn.start(challenge));
  }

  @Public()
  @StrictLimit()
  @Get('linkedin/callback')
  @ApiOperation({ summary: 'LinkedIn redirect target; returns the user to the app' })
  async linkedInCallback(
    @Query('code') code: unknown,
    @Query('state') state: unknown,
    @Res() res: Response,
  ): Promise<void> {
    res.redirect(await this.linkedIn.callback({ code, state }));
  }

  @Public()
  @StrictLimit()
  @Post('linkedin/exchange')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Exchange the LinkedIn one-time code for a session' })
  async linkedInExchange(
    @Body(new ZodValidationPipe(LinkedInExchangeSchema)) dto: LinkedInExchangeDto,
  ): Promise<ApiResponse<AuthSession>> {
    return { success: true, data: await this.linkedIn.exchange(dto), error: null };
  }
}
