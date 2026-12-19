import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthService, type JwtPayload } from './auth.service';

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context
      .switchToHttp()
      .getRequest<
        Request & {
          user?: JwtPayload;
          tenant?: { companyId: string; companySlug: string; role: 'owner' | 'admin' };
        }
      >();

    const user = req.user;
    const rawSlug = req.params.slug;
    const slug = Array.isArray(rawSlug) ? rawSlug[0] : rawSlug;

    if (!user || !slug) {
      throw new ForbiddenException('Не указан идентификатор студии');
    }

    // Fast check: token itself is scoped to a specific companySlug
    if (user.companySlug !== slug.toLowerCase()) {
      throw new ForbiddenException(
        'Межтенантный доступ заблокирован: токен выдан для другой студии',
      );
    }

    // Authoritative live DB check against company_memberships (revocation-safe!)
    const verified = await this.authService.verifyMembership(user.sub, slug);
    req.tenant = {
      companyId: verified.companyId,
      companySlug: verified.companySlug,
      role: verified.role,
    };
    return true;
  }
}
