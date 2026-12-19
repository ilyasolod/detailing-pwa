import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import type { Request } from 'express';
import { AUTH_COOKIE_NAME } from '../auth/jwt-auth.guard';

export const CSRF_COOKIE_NAME = 'detailing_csrf_token';
export const CSRF_HEADER_NAME = 'x-csrf-token';
export const REQUESTED_WITH_HEADER = 'x-requested-with';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function getAllowedOrigins(): Set<string> {
  const raw =
    process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000';
  return new Set(
    raw
      .split(',')
      .map((o) => o.trim().toLowerCase())
      .filter(Boolean),
  );
}

function timingSafeCompare(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

@Injectable()
export class CsrfOriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method.toUpperCase())) {
      return true;
    }

    const allowedOrigins = getAllowedOrigins();

    // 1. Strict Origin / Referer validation (blocks Subdomain & Cross-Origin CSRF even behind Next.js proxy)
    const originHeader = req.headers.origin;
    const refererHeader = req.headers.referer;

    if (typeof originHeader === 'string' && originHeader.length > 0) {
      if (!allowedOrigins.has(originHeader.trim().toLowerCase())) {
        throw new ForbiddenException('CSRF защита: недопустимый Origin запроса');
      }
    } else if (typeof refererHeader === 'string' && refererHeader.length > 0) {
      try {
        const refOrigin = new URL(refererHeader).origin.toLowerCase();
        if (!allowedOrigins.has(refOrigin)) {
          throw new ForbiddenException(
            'CSRF защита: недопустимый Referer запроса',
          );
        }
      } catch {
        throw new ForbiddenException('CSRF защита: некорректный Referer');
      }
    }

    // 2. Require custom X-Requested-With header on ALL mutating requests (blocks HTML <form> Login CSRF)
    const requestedWith = req.headers[REQUESTED_WITH_HEADER];
    if (requestedWith !== 'DetailingPWA') {
      throw new ForbiddenException(
        'CSRF защита: отсутствует обязательный заголовок X-Requested-With',
      );
    }

    // 3. Double-Submit Cryptographic CSRF Token required whenever session cookie is present
    const hasSessionCookie =
      typeof req.cookies?.[AUTH_COOKIE_NAME] === 'string' &&
      req.cookies[AUTH_COOKIE_NAME].length > 0;

    if (hasSessionCookie && req.path !== '/api/auth/login') {
      const csrfCookie = req.cookies?.[CSRF_COOKIE_NAME];
      const csrfHeader = req.headers[CSRF_HEADER_NAME];

      if (
        typeof csrfCookie !== 'string' ||
        typeof csrfHeader !== 'string' ||
        !timingSafeCompare(csrfCookie, csrfHeader)
      ) {
        throw new ForbiddenException(
          'CSRF защита: отсутствует или не совпадает X-CSRF-Token',
        );
      }
    }

    return true;
  }
}
