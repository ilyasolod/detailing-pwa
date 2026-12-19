import { Controller, Get, Inject, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { BookingsModule } from './bookings/bookings.module';
import { DatabaseModule } from './database/database.module';
import { DatabaseService } from './database/database.service';
import { CsrfOriginGuard } from './security/csrf-origin.guard';
import { TenantIpThrottlerGuard } from './security/tenant-throttler.guard';
import { StudiosModule } from './studios/studios.module';

@Controller('health')
export class HealthController {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  @Get()
  async check() {
    const res = await this.db.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM companies WHERE active = TRUE`,
    );
    return {
      status: 'ok',
      engine: this.db.getEngineMode(),
      activeStudios: Number(res.rows[0]?.cnt || 0),
      securityHardened: true,
      timestamp: new Date().toISOString(),
    };
  }
}

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 120,
      },
    ]),
    DatabaseModule,
    AuthModule,
    StudiosModule,
    BookingsModule,
    AdminModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: TenantIpThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: CsrfOriginGuard,
    },
  ],
})
export class AppModule {}
