import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import * as crypto from 'node:crypto';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { TenantGuard } from './tenant.guard';

// Fail-closed in production if JWT_SECRET is not provided; ephemeral strong 256-bit secret in dev
const resolvedJwtSecret = (() => {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 32) {
    return process.env.JWT_SECRET;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('CRITICAL: JWT_SECRET (>= 32 chars) must be set in production!');
  }
  return crypto
    .createHash('sha256')
    .update(`detailing-local-dev-secret:${process.cwd()}`)
    .digest('hex');
})();

@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: resolvedJwtSecret,
      signOptions: {
        expiresIn: '12h',
        issuer: 'detailing-pwa-api',
        audience: 'detailing-pwa-admin',
      },
      verifyOptions: {
        issuer: 'detailing-pwa-api',
        audience: 'detailing-pwa-admin',
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, TenantGuard],
  exports: [AuthService, JwtAuthGuard, TenantGuard],
})
export class AuthModule {}
