import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import * as crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { extractVerifiedClientIp } from '../security/client-ip.util';
import { CSRF_COOKIE_NAME } from '../security/csrf-origin.guard';
import { AuthService, type JwtPayload } from './auth.service';
import { AUTH_COOKIE_NAME, JwtAuthGuard } from './jwt-auth.guard';

export class LoginDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  slug!: string;

  @IsEmail({}, { message: 'Введите корректный email администратора' })
  @MaxLength(160)
  email!: string;

  @IsString()
  @MinLength(4)
  @MaxLength(128)
  password!: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(4)
  @MaxLength(128)
  currentPassword!: string;

  @IsString()
  @MinLength(8, { message: 'Новый пароль должен содержать не менее 8 символов' })
  @MaxLength(128)
  newPassword!: string;
}

export class ChangeLoginDto {
  @IsString()
  @MinLength(4)
  @MaxLength(128)
  currentPassword!: string;

  @IsEmail({}, { message: 'Укажите корректный email (логин)' })
  @MaxLength(160)
  newEmail!: string;
}

function setSessionAndCsrfCookies(res: Response, jwtToken: string): string {
  const isProd = process.env.NODE_ENV === 'production';
  const csrfToken = crypto.randomBytes(24).toString('hex');

  res.cookie(AUTH_COOKIE_NAME, jwtToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'strict',
    path: '/',
    maxAge: 1000 * 60 * 60 * 12,
  });

  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure: isProd,
    sameSite: 'strict',
    path: '/',
    maxAge: 1000 * 60 * 60 * 12,
  });

  return csrfToken;
}

@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  async login(
    @Req() req: Request,
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const clientIp = extractVerifiedClientIp(req);
    const result = await this.authService.loginForStudio({
      slug: dto.slug,
      email: dto.email,
      password: dto.password,
      clientIp,
    });

    const csrfToken = setSessionAndCsrfCookies(res, result.token);

    return {
      authenticated: true,
      csrfToken,
      user: result.user,
      company: result.company,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @HttpCode(200)
  async logout(
    @Req() req: Request & { user?: JwtPayload },
    @Res({ passthrough: true }) res: Response,
  ) {
    if (req.user?.sub) {
      await this.authService.revokeUserSessions(req.user.sub);
    }
    res.clearCookie(AUTH_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'strict',
      path: '/',
    });
    res.clearCookie(CSRF_COOKIE_NAME, {
      httpOnly: false,
      sameSite: 'strict',
      path: '/',
    });
    return { authenticated: false };
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async me(
    @Req() req: Request & { user?: JwtPayload },
    @Res({ passthrough: true }) res: Response,
    @Query('slug') slug?: string,
  ) {
    const user = req.user!;
    const targetSlug = (slug || user.companySlug || '').trim().toLowerCase();

    if (targetSlug !== user.companySlug) {
      return {
        authenticated: false,
        reason: 'TENANT_MISMATCH',
        activeCompanySlug: user.companySlug,
      };
    }

    // Ensure CSRF cookie exists if missing in browser
    let csrfToken = req.cookies?.[CSRF_COOKIE_NAME];
    if (!csrfToken) {
      csrfToken = crypto.randomBytes(24).toString('hex');
      res.cookie(CSRF_COOKIE_NAME, csrfToken, {
        httpOnly: false,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
        maxAge: 1000 * 60 * 60 * 12,
      });
    }

    const verified = await this.authService.verifyMembership(
      user.sub,
      targetSlug,
    );
    return {
      authenticated: true,
      csrfToken,
      user: {
        id: user.sub,
        email: verified.email,
        fullName: verified.fullName,
        role: verified.role,
      },
      company: {
        id: verified.companyId,
        slug: verified.companySlug,
        name: verified.companyName,
      },
    };
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard)
  @Patch('login')
  async updateLogin(
    @Req() req: Request & { user?: JwtPayload },
    @Body() dto: ChangeLoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.changeLogin({
      user: req.user!,
      currentPassword: dto.currentPassword,
      newEmail: dto.newEmail,
    });

    const csrfToken = setSessionAndCsrfCookies(res, result.token);
    return { ok: true, email: result.email, csrfToken };
  }

  @UseGuards(JwtAuthGuard)
  @Patch('password')
  async updatePassword(
    @Req() req: Request & { user?: JwtPayload },
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const freshToken = await this.authService.changePassword({
      user: req.user!,
      currentPassword: dto.currentPassword,
      newPassword: dto.newPassword,
    });

    const csrfToken = setSessionAndCsrfCookies(res, freshToken);
    return { ok: true, csrfToken };
  }
}
