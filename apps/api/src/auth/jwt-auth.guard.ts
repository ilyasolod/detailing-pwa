import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { AuthService, type JwtPayload } from './auth.service';

export const AUTH_COOKIE_NAME = 'detailing_access_token';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(JwtService) private readonly jwt: JwtService,
    @Inject(AuthService) private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context
      .switchToHttp()
      .getRequest<Request & { user?: JwtPayload }>();
    const token = this.extractToken(req);
    if (!token) {
      throw new UnauthorizedException('Требуется авторизация владельца студии');
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Сессия истекла или недействительна');
    }

    if (typeof payload.ver !== 'number') {
      throw new UnauthorizedException('Устаревший формат сессии');
    }

    // Live DB check of token_version — ensures instant revocation on logout or password change!
    await this.authService.verifyLiveTokenVersion(payload.sub, payload.ver);

    req.user = payload;
    return true;
  }

  private extractToken(req: Request): string | null {
    const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
    if (typeof cookieToken === 'string' && cookieToken.length > 0) {
      return cookieToken;
    }
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    return null;
  }
}
