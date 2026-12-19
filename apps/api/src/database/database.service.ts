import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Pool, PoolClient } from 'pg';
import { PGlite } from '@electric-sql/pglite';
import * as fs from 'node:fs';
import * as path from 'node:path';

export interface QueryResultRow {
  [column: string]: any;
}

export interface DbTransactionClient {
  query<T extends QueryResultRow = any>(
    sql: string,
    params?: any[],
  ): Promise<{ rows: T[]; rowCount: number }>;
}

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private pool: Pool | null = null;
  private pglite: PGlite | null = null;
  private mode: 'pg-pool' | 'pglite' = 'pglite';
  private txMutex: Promise<void> = Promise.resolve();

  getEngineMode(): string {
    return this.mode === 'pg-pool'
      ? 'PostgreSQL (TCP Pool)'
      : 'PostgreSQL 16 (Embedded PGlite)';
  }

  async onModuleInit(): Promise<void> {
    const dbUrl = process.env.DATABASE_URL?.trim();

    // Fail-closed in production: never silently boot an embedded single-file DB
    if (
      process.env.NODE_ENV === 'production' &&
      !dbUrl &&
      process.env.USE_EMBEDDED_PG !== 'true'
    ) {
      throw new Error(
        'CRITICAL: DATABASE_URL must be set in production (or explicitly USE_EMBEDDED_PG=true for demo stand)!',
      );
    }

    if (dbUrl && process.env.USE_EMBEDDED_PG !== 'true') {
      try {
        const candidatePool = new Pool({
          connectionString: dbUrl,
          max: 20,
          idleTimeoutMillis: 30_000,
          connectionTimeoutMillis: 2_500,
        });
        await candidatePool.query('SELECT 1');
        this.pool = candidatePool;
        this.mode = 'pg-pool';
        this.logger.log('Connected to external PostgreSQL via DATABASE_URL');
      } catch (err: unknown) {
        if (process.env.NODE_ENV === 'production') {
          throw new Error(
            `CRITICAL: Failed to connect to production PostgreSQL: ${
              err instanceof Error ? err.message : String(err)
            }`,
          );
        }
        this.logger.warn(
          `External DATABASE_URL unreachable (${
            err instanceof Error ? err.message : String(err)
          }). Falling back to embedded PostgreSQL 16 engine (.pgdata).`,
        );
      }
    }

    if (!this.pool) {
      const dataDir =
        process.env.PGLITE_DATA_DIR || path.resolve(process.cwd(), '.pgdata');
      fs.mkdirSync(dataDir, { recursive: true });
      this.pglite = await PGlite.create(dataDir);
      this.mode = 'pglite';
      this.logger.log(`Booted persistent PostgreSQL 16 engine at ${dataDir}`);
    }

    await this.applyMigrations();
  }

  private async applyMigrations(): Promise<void> {
    const dirs = [
      path.resolve(process.cwd(), 'sql'),
      path.resolve(__dirname, '..', '..', 'sql'),
    ];
    const sqlDir = dirs.find((d) => fs.existsSync(d));
    if (!sqlDir) {
      throw new Error('PostgreSQL migrations directory sql/ not found');
    }

    const files = fs
      .readdirSync(sqlDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const ddl = fs.readFileSync(path.join(sqlDir, file), 'utf8');
      if (this.pool) {
        await this.pool.query(ddl);
      } else if (this.pglite) {
        await this.pglite.exec(ddl);
      }
      this.logger.log(`Applied PostgreSQL migration ${file}`);
    }
  }

  async query<T extends QueryResultRow = any>(
    sql: string,
    params: any[] = [],
  ): Promise<{ rows: T[]; rowCount: number }> {
    if (this.pool) {
      const res = await this.pool.query(sql, params);
      return { rows: res.rows as T[], rowCount: res.rowCount ?? res.rows.length };
    }
    if (!this.pglite) {
      throw new Error('PostgreSQL engine is not initialized');
    }
    const res = await this.pglite.query<T>(sql, params);
    return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
  }

  async transaction<R>(fn: (tx: DbTransactionClient) => Promise<R>): Promise<R> {
    if (this.pool) {
      const client: PoolClient = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const txClient: DbTransactionClient = {
          query: async <T extends QueryResultRow = any>(
            sql: string,
            params: any[] = [],
          ) => {
            const res = await client.query(sql, params);
            return {
              rows: res.rows as T[],
              rowCount: res.rowCount ?? res.rows.length,
            };
          },
        };
        const result = await fn(txClient);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    if (!this.pglite) {
      throw new Error('PostgreSQL engine is not initialized');
    }

    let releaseMutex!: () => void;
    const prev = this.txMutex;
    this.txMutex = new Promise<void>((resolve) => {
      releaseMutex = resolve;
    });

    await prev;
    try {
      return await this.pglite.transaction(async (pgTx) => {
        const txClient: DbTransactionClient = {
          query: async <T extends QueryResultRow = any>(
            sql: string,
            params: any[] = [],
          ) => {
            const res = await pgTx.query<T>(sql, params);
            return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
          },
        };
        return fn(txClient);
      });
    } finally {
      releaseMutex();
    }
  }

  /**
   * Executes a transaction strictly scoped to `companyId` via PostgreSQL session variable
   * `app.current_company_id`, activating kernel-level FORCE ROW LEVEL SECURITY policies!
   */
  async withTenant<R>(
    companyId: string,
    fn: (tx: DbTransactionClient) => Promise<R>,
  ): Promise<R> {
    return this.transaction(async (tx) => {
      await tx.query(
        `SELECT set_config('app.current_company_id', $1, true)`,
        [companyId],
      );
      try {
        return await fn(tx);
      } finally {
        await tx.query(
          `SELECT set_config('app.current_company_id', '', true)`,
        );
      }
    });
  }

  async onModuleDestroy(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
    }
    if (this.pglite) {
      await this.pglite.close();
    }
  }
}
