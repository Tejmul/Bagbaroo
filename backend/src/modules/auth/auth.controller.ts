import { Body, Controller, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { Public } from '../../common/auth/decorators.js';
import { forbidden } from '../../common/errors/app-error.js';
import { ENV, type Env } from '../../config/env.js';
import {
  AcceptInvitationDto,
  DemoLoginDto,
  EmailLoginDto,
  ForgotPasswordDto,
  InvitationEmailDto,
  LoginCodeDto,
  OtpSessionDto,
  PasswordLoginDto,
  ResetPasswordDto,
  SendOtpDto,
  SessionDto,
  TokenDto,
  VerifyOtpDto,
} from './auth.dto.js';
import { AuthService } from './auth.service.js';
import { SessionService, type IssuedSession } from './session.service.js';

const COOKIE = 'refresh';

@Controller('auth')
@Public()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Post('user/otp/send')
  @HttpCode(204)
  async sendOtp(@Body() body: SendOtpDto): Promise<void> {
    await this.auth.sendOtp(body);
  }

  @Post('user/otp/verify')
  @HttpCode(200)
  async verifyOtp(@Body() body: VerifyOtpDto, @Res({ passthrough: true }) res: Response): Promise<OtpSessionDto> {
    const issued = await this.auth.verifyOtp(body);
    return { ...this.hand(issued, res), isNew: issued.isNew };
  }

  /** One door for everyone who signs in by email. The answer, not the form, says what comes next. */
  @Post('login')
  @HttpCode(200)
  async login(@Body() body: PasswordLoginDto, @Res({ passthrough: true }) res: Response): Promise<EmailLoginDto> {
    const result = await this.auth.emailLogin(body);
    return 'issued' in result
      ? { session: this.hand(result.issued, res), challengeId: null }
      : { session: null, challengeId: result.challengeId };
  }

  /** For the demo page on a developer's computer. Answers 404 unless DEMO_LOGIN is on. */
  @Post('demo')
  @HttpCode(200)
  async demo(@Body() body: DemoLoginDto, @Res({ passthrough: true }) res: Response): Promise<SessionDto> {
    return this.hand(await this.auth.demoLogin(body.as), res);
  }

  @Post('login/code')
  @HttpCode(200)
  async loginCode(@Body() body: LoginCodeDto, @Res({ passthrough: true }) res: Response): Promise<SessionDto> {
    return this.hand(await this.auth.loginCode(body), res);
  }

  @Post('vendor/invitation/check')
  @HttpCode(200)
  checkInvitation(@Body() { token }: TokenDto): Promise<InvitationEmailDto> {
    return this.auth.invitationEmail(token);
  }

  @Post('vendor/invitation/accept')
  @HttpCode(200)
  async acceptInvitation(
    @Body() body: AcceptInvitationDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<SessionDto> {
    return this.hand(await this.auth.acceptInvitation(body), res);
  }

  @Post('vendor/password/forgot')
  @HttpCode(204)
  async forgotPassword(@Body() body: ForgotPasswordDto): Promise<void> {
    await this.auth.forgotPassword(body.email, body.botToken);
  }

  @Post('vendor/password/reset')
  @HttpCode(204)
  async resetPassword(@Body() body: ResetPasswordDto): Promise<void> {
    await this.auth.resetPassword(body);
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<SessionDto> {
    this.assertOwnSite(req);
    return this.hand(await this.sessions.refresh(readCookie(req)), res);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    this.assertOwnSite(req);
    await this.sessions.end(readCookie(req));
    res.clearCookie(COOKIE, this.cookie());
  }

  /** The two endpoints that use the cookie are closed to other sites (SECURITY.md 3.5). */
  private assertOwnSite(req: Request) {
    const origin = req.headers.origin;
    if (!origin || !this.env.FRONTEND_ORIGINS.includes(origin) || !req.headers['x-requested-with']) throw forbidden();
  }

  private hand(issued: IssuedSession, res: Response): SessionDto {
    res.cookie(COOKIE, issued.refreshToken, { ...this.cookie(), expires: issued.expiresAt });
    return issued.session;
  }

  private cookie(): CookieOptions {
    return { httpOnly: true, secure: this.env.NODE_ENV === 'production', sameSite: 'strict', path: '/api/v1/auth' };
  }
}

const readCookie = (req: Request): string | undefined => {
  const value: unknown = (req.cookies as Record<string, unknown> | undefined)?.[COOKIE];
  return typeof value === 'string' ? value : undefined;
};
