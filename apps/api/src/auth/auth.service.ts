import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { DatabaseService } from '../database/database.service';

const DUMMY_BCRYPT_HASH =
  '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

export interface JwtPayload {
  sub: string;
  email: string;
  companyId: string;
  companySlug: string;
  role: 'owner' | 'admin';
  ver: number;
}

@Injectable()
export class AuthService implements OnModuleInit, OnModuleDestroy {
  private attemptCleanupTimer: NodeJS.Timeout | null = null;

  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(JwtService) private readonly jwt: JwtService,
  ) {}

  onModuleInit(): void {
    // Periodic cleanup of stale brute-force counters (prevents unbounded table growth)
    const cleanup = () => {
      this.db
        .query(
          `DELETE FROM login_attempts
           WHERE updated_at < NOW() - INTERVAL '1 day'`,
        )
        .catch(() => null);
    };
    cleanup();
    this.attemptCleanupTimer = setInterval(cleanup, 60 * 60_000);
  }

  onModuleDestroy(): void {
    if (this.attemptCleanupTimer) {
      clearInterval(this.attemptCleanupTimer);
    }
  }

  async loginForStudio(params: {
    slug: string;
    email: string;
    password: string;
    clientIp: string;
  }): Promise<{
    token: string;
    user: { id: string; email: string; fullName: string; role: string };
    company: { id: string; slug: string; name: string };
  }> {
    const cleanSlug = (params.slug || '').trim().toLowerCase();
    const cleanEmail = (params.email || '').trim().toLowerCase();
    const plainPassword = params.password || '';
    const clientIp = (params.clientIp || '127.0.0.1').trim();

    if (!cleanSlug || !cleanEmail || !plainPassword) {
      throw new BadRequestException('Укажите email и пароль');
    }

    // 1. Check Per-(Email + IP) lockout BEFORE allowing brute-force from this IP
    const attemptRes = await this.db.query<{
      failed_count: number;
      locked_until: string | null;
    }>(
      `SELECT failed_count, locked_until
       FROM login_attempts
       WHERE email = $1 AND client_ip = $2`,
      [cleanEmail, clientIp],
    );
    const attempt = attemptRes.rows[0];
    if (
      attempt?.locked_until &&
      new Date(attempt.locked_until).getTime() > Date.now()
    ) {
      const minsLeft = Math.ceil(
        (new Date(attempt.locked_until).getTime() - Date.now()) / 60_000,
      );
      throw new ForbiddenException(
        `С вашего IP превышен лимит попыток входа. Повторите через ${minsLeft} мин.`,
      );
    }

    const companyRes = await this.db.query<{
      id: string;
      slug: string;
      name: string;
      active: boolean;
    }>(`SELECT id, slug, name, active FROM companies WHERE slug = $1`, [
      cleanSlug,
    ]);

    const company = companyRes.rows[0];
    if (!company || !company.active) {
      await bcrypt.compare(plainPassword, DUMMY_BCRYPT_HASH);
      throw new UnauthorizedException('Неверный email или пароль');
    }

    const userRes = await this.db.query<{
      id: string;
      email: string;
      password_hash: string;
      full_name: string;
      is_active: boolean;
      token_version: number;
    }>(
      `SELECT id, email, password_hash, full_name, is_active, token_version
       FROM users WHERE email = $1`,
      [cleanEmail],
    );

    const user = userRes.rows[0];
    if (!user || !user.is_active) {
      await bcrypt.compare(plainPassword, DUMMY_BCRYPT_HASH);
      await this.recordFailedAttempt(cleanEmail, clientIp, attempt?.failed_count || 0);
      throw new UnauthorizedException('Неверный email или пароль');
    }

    const passwordValid = await bcrypt.compare(plainPassword, user.password_hash);
    if (!passwordValid) {
      await this.recordFailedAttempt(cleanEmail, clientIp, attempt?.failed_count || 0);
      throw new UnauthorizedException('Неверный email или пароль');
    }

    // Clear failed attempts ONLY for this (email, clientIp)
    if (attempt) {
      await this.db.query(
        `DELETE FROM login_attempts WHERE email = $1 AND client_ip = $2`,
        [cleanEmail, clientIp],
      );
    }

    const memberRes = await this.db.query<{ role: 'owner' | 'admin' }>(
      `SELECT role FROM company_memberships WHERE company_id = $1 AND user_id = $2`,
      [company.id, user.id],
    );
    const membership = memberRes.rows[0];
    if (!membership) {
      // Не раскрываем, что пароль верный, но аккаунт не привязан к этой студии
      throw new UnauthorizedException('Неверный email или пароль');
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      companyId: company.id,
      companySlug: company.slug,
      role: membership.role,
      ver: user.token_version || 1,
    };

    const token = await this.jwt.signAsync(payload);

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        role: membership.role,
      },
      company: {
        id: company.id,
        slug: company.slug,
        name: company.name,
      },
    };
  }

  private async recordFailedAttempt(
    email: string,
    clientIp: string,
    prevCount: number,
  ): Promise<void> {
    const nextCount = prevCount + 1;
    const lockedUntil =
      nextCount >= 5 ? new Date(Date.now() + 15 * 60_000).toISOString() : null;

    await this.db.query(
      `INSERT INTO login_attempts (email, client_ip, failed_count, locked_until, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (email, client_ip) DO UPDATE SET
         failed_count = EXCLUDED.failed_count,
         locked_until = EXCLUDED.locked_until,
         updated_at = NOW()`,
      [email, clientIp, nextCount, lockedUntil],
    );
  }

  async verifyLiveTokenVersion(userId: string, tokenVer: number): Promise<void> {
    const res = await this.db.query<{
      is_active: boolean;
      token_version: number;
    }>(`SELECT is_active, token_version FROM users WHERE id = $1`, [userId]);

    const row = res.rows[0];
    if (!row || !row.is_active || row.token_version !== tokenVer) {
      throw new UnauthorizedException(
        'Сессия отозвана (выполнен выход или изменены учётные данные)',
      );
    }
  }

  async revokeUserSessions(userId: string): Promise<void> {
    await this.db.query(
      `UPDATE users SET token_version = token_version + 1, updated_at = NOW() WHERE id = $1`,
      [userId],
    );
  }

  async verifyMembership(
    userId: string,
    slug: string,
  ): Promise<{
    companyId: string;
    companySlug: string;
    companyName: string;
    role: 'owner' | 'admin';
    email: string;
    fullName: string;
  }> {
    const res = await this.db.query<{
      company_id: string;
      company_slug: string;
      company_name: string;
      role: 'owner' | 'admin';
      email: string;
      full_name: string;
    }>(
      `SELECT
         c.id AS company_id,
         c.slug AS company_slug,
         c.name AS company_name,
         cm.role AS role,
         u.email AS email,
         u.full_name AS full_name
       FROM company_memberships cm
       JOIN companies c ON c.id = cm.company_id
       JOIN users u ON u.id = cm.user_id
       WHERE cm.user_id = $1 AND c.slug = $2 AND c.active = TRUE AND u.is_active = TRUE`,
      [userId, slug.trim().toLowerCase()],
    );

    const row = res.rows[0];
    if (!row) {
      throw new ForbiddenException(
        'Доступ к панели управления этой студии запрещён',
      );
    }

    return {
      companyId: row.company_id,
      companySlug: row.company_slug,
      companyName: row.company_name,
      role: row.role,
      email: row.email,
      fullName: row.full_name,
    };
  }

  async changeLogin(params: {
    user: JwtPayload;
    currentPassword: string;
    newEmail: string;
  }): Promise<{ token: string; email: string }> {
    const nextEmail = (params.newEmail || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail) || nextEmail.length > 160) {
      throw new BadRequestException('Укажите корректный email (логин)');
    }

    const res = await this.db.query<{
      email: string;
      password_hash: string;
      token_version: number;
    }>(
      `SELECT email, password_hash, token_version
       FROM users WHERE id = $1 AND is_active = TRUE`,
      [params.user.sub],
    );
    const userRow = res.rows[0];
    if (!userRow) {
      throw new UnauthorizedException('Пользователь не найден');
    }

    const valid = await bcrypt.compare(
      params.currentPassword || '',
      userRow.password_hash,
    );
    if (!valid) {
      throw new UnauthorizedException('Текущий пароль указан неверно');
    }

    if (nextEmail === String(userRow.email || '').toLowerCase()) {
      throw new BadRequestException('Новый логин совпадает с текущим');
    }

    const takenRes = await this.db.query<{ id: string }>(
      `SELECT id FROM users WHERE lower(email) = $1 AND id <> $2`,
      [nextEmail, params.user.sub],
    );
    if (takenRes.rows[0]) {
      throw new ConflictException('Этот логин уже занят другим аккаунтом');
    }

    const nextVersion = (userRow.token_version || 1) + 1;
    try {
      await this.db.query(
        `UPDATE users
         SET email = $1, token_version = $2, updated_at = NOW()
         WHERE id = $3`,
        [nextEmail, nextVersion, params.user.sub],
      );
    } catch (err: unknown) {
      // Unique constraint race: another account took the email concurrently
      if ((err as { code?: string })?.code === '23505') {
        throw new ConflictException('Этот логин уже занят другим аккаунтом');
      }
      throw err;
    }

    // Старые попытки входа для прежнего/нового email больше не актуальны
    await this.db.query(
      `DELETE FROM login_attempts WHERE email = $1 OR email = $2`,
      [String(userRow.email || '').toLowerCase(), nextEmail],
    );

    const nextPayload: JwtPayload = {
      sub: params.user.sub,
      email: nextEmail,
      companyId: params.user.companyId,
      companySlug: params.user.companySlug,
      role: params.user.role,
      ver: nextVersion,
    };
    const token = await this.jwt.signAsync(nextPayload);
    return { token, email: nextEmail };
  }

  async changePassword(params: {
    user: JwtPayload;
    currentPassword: string;
    newPassword: string;
  }): Promise<string> {
    if (!params.newPassword || params.newPassword.length < 8) {
      throw new BadRequestException(
        'Новый пароль должен содержать минимум 8 символов',
      );
    }

    const res = await this.db.query<{
      password_hash: string;
      token_version: number;
    }>(
      `SELECT password_hash, token_version FROM users WHERE id = $1 AND is_active = TRUE`,
      [params.user.sub],
    );
    const userRow = res.rows[0];
    if (!userRow) {
      throw new UnauthorizedException('Пользователь не найден');
    }

    const valid = await bcrypt.compare(
      params.currentPassword || '',
      userRow.password_hash,
    );
    if (!valid) {
      throw new UnauthorizedException('Текущий пароль указан неверно');
    }

    const nextHash = await bcrypt.hash(params.newPassword, 10);
    const nextVersion = (userRow.token_version || 1) + 1;

    // Increment token_version so ALL previously issued / stolen JWTs become instantly invalid!
    await this.db.query(
      `UPDATE users
       SET password_hash = $1, token_version = $2, updated_at = NOW()
       WHERE id = $3`,
      [nextHash, nextVersion, params.user.sub],
    );

    // Issue fresh JWT with new token_version only for the legitimate caller
    const nextPayload: JwtPayload = {
      sub: params.user.sub,
      email: params.user.email,
      companyId: params.user.companyId,
      companySlug: params.user.companySlug,
      role: params.user.role,
      ver: nextVersion,
    };
    return this.jwt.signAsync(nextPayload);
  }
}
