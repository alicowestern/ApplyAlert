import { Body, Controller, Get, HttpCode, HttpStatus, Logger, Param, ParseEnumPipe, Post, Query, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import type {
  ApiResponse,
  AuthProviders,
  AuthSession,
  AuthUser,
  DeleteAccountDto,
  EmailCredentialsDto,
  PasswordResetConfirmDto,
  PasswordResetRequestDto,
  SocialExchangeDto,
  SocialProvider,
} from '@applyalert/contracts';
import {
  DeleteAccountSchema,
  LoginSchema,
  PasswordResetConfirmSchema,
  PasswordResetRequestSchema,
  RegisterSchema,
  SocialChallengeSchema,
  SocialExchangeSchema,
  SocialProviderSchema,
} from '@applyalert/validation';
import { MailService } from '../../mail/mail.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ExampleBody } from '../../common/docs/body-examples';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AccountService } from './account.service';
import { AuthenticatedUser, getBearerToken, Public } from './auth.guard';
import { AuthService } from './auth.service';
import { SocialLoginService } from './social-login.service';

/** Slows down password guessing: 10 attempts per minute per IP and route. */
const StrictLimit = () => Throttle({ default: { limit: 10, ttl: 60_000 } });

@ApiTags('auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly authService: AuthService,
    private readonly accounts: AccountService,
    private readonly mail: MailService,
    private readonly social: SocialLoginService,
  ) {}

  @Public()
  @StrictLimit()
  @Post('register')
  @ApiOperation({ summary: 'Create an account with email and password' })
  @ExampleBody('register')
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
  @ExampleBody('login')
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

  @StrictLimit()
  @Post('delete-account')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Permanently delete the account and all its data' })
  @ExampleBody('deleteAccount')
  async deleteAccount(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(DeleteAccountSchema)) dto: DeleteAccountDto,
  ): Promise<void> {
    await this.accounts.deleteAccount(user.id, dto.password);
  }

  @Public()
  @StrictLimit()
  @Post('password-reset/request')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Email a password reset code, if the account exists' })
  @ExampleBody('passwordResetRequest')
  requestPasswordReset(@Body(new ZodValidationPipe(PasswordResetRequestSchema)) dto: PasswordResetRequestDto): void {
    // Not awaited: response time would reveal whether the account exists
    this.accounts
      .sendResetCode(dto.email)
      .catch((err: Error) => this.logger.error(`Password reset email failed: ${err.message}`));
  }

  @Public()
  @StrictLimit()
  @Post('password-reset/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Set a new password with the emailed code; signs out other devices' })
  @ExampleBody('passwordResetConfirm')
  async confirmPasswordReset(
    @Body(new ZodValidationPipe(PasswordResetConfirmSchema)) dto: PasswordResetConfirmDto,
  ): Promise<ApiResponse<AuthSession>> {
    return { success: true, data: await this.accounts.resetPassword(dto), error: null };
  }

  @Public()
  @Get('providers')
  @ApiOperation({ summary: 'List optional sign-in methods' })
  providers(): ApiResponse<AuthProviders> {
    const data = {
      google: this.social.isConfigured('google'),
      linkedin: this.social.isConfigured('linkedin'),
      passwordReset: this.mail.isAvailable(),
    };
    return { success: true, data, error: null };
  }

  @Public()
  @StrictLimit()
  @Get(':provider/start')
  @ApiOperation({ summary: 'Redirect to Google or LinkedIn' })
  async socialStart(
    @Param('provider', new ParseEnumPipe(SocialProviderSchema.enum)) provider: SocialProvider,
    @Query('challenge', new ZodValidationPipe(SocialChallengeSchema)) challenge: string,
    @Res() res: Response,
  ): Promise<void> {
    res.redirect(await this.social.start(provider, challenge));
  }

  @Public()
  @StrictLimit()
  @Get(':provider/callback')
  @ApiOperation({ summary: 'Google or LinkedIn redirect target; returns the user to the app' })
  async socialCallback(
    @Param('provider', new ParseEnumPipe(SocialProviderSchema.enum)) provider: SocialProvider,
    @Query('code') code: unknown,
    @Query('state') state: unknown,
    @Res() res: Response,
  ): Promise<void> {
    res.redirect(await this.social.callback(provider, { code, state }));
  }

  @Public()
  @StrictLimit()
  @Post('social/exchange')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Exchange the one-time code from the redirect for a session' })
  @ExampleBody('socialExchange')
  async socialExchange(
    @Body(new ZodValidationPipe(SocialExchangeSchema)) dto: SocialExchangeDto,
  ): Promise<ApiResponse<AuthSession>> {
    return { success: true, data: await this.social.exchange(dto), error: null };
  }
}
