import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { extractVerifiedClientIp } from './client-ip.util';

@Injectable()
export class TenantIpThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const expressReq = req as unknown as Request;
    const ip = extractVerifiedClientIp(expressReq);
    const paramSlug =
      typeof expressReq.params?.slug === 'string'
        ? expressReq.params.slug
        : typeof (expressReq.body as any)?.slug === 'string'
          ? (expressReq.body as any).slug
          : 'global';
    return `${ip}:${String(paramSlug).toLowerCase().slice(0, 64)}`;
  }
}
