import { Pool, type PoolClient } from 'pg';

/**
 * Minimal SQL surface shared by node-postgres (production) and PGlite (tests),
 * so the exact same tenant-scoping code runs in both.
 */
export interface SqlClient {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

export interface SqlTransactor {
  transaction<R>(fn: (client: SqlClient) => Promise<R>): Promise<R>;
}

/** Role created in migrations/006_catalogue_assistant.sql. It has no BYPASSRLS. */
export const ASSISTANT_DB_ROLE = 'catalogue_assistant';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function assertTenantId(tenantId: string): void {
  if (!UUID_RE.test(tenantId)) {
    throw new Error('Invalid tenant id');
  }
}

/**
 * Runs `fn` inside a transaction that:
 *   1. drops to the least-privilege catalogue_assistant role, and
 *   2. pins app.current_tenant_id, which every RLS policy reads.
 *
 * Both settings are LOCAL, so they end with the transaction and can never leak
 * to another request through a pooled connection. The tenant id must come from
 * the authenticated request context (req.tenant.id), never from user input.
 */
export async function withTenant<R>(
  db: SqlTransactor,
  tenantId: string,
  fn: (client: SqlClient) => Promise<R>,
): Promise<R> {
  assertTenantId(tenantId);
  return db.transaction(async (client) => {
    await client.query(`SET LOCAL ROLE ${ASSISTANT_DB_ROLE}`);
    await client.query(`SELECT set_config('search_path', 'public, extensions', true)`);
    await client.query(`SELECT set_config('app.current_tenant_id', $1, true)`, [tenantId]);
    return fn(client);
  });
}

/** Adapts a node-postgres Pool to SqlTransactor. */
export function poolTransactor(pool: Pool): SqlTransactor {
  return {
    async transaction<R>(fn: (client: SqlClient) => Promise<R>): Promise<R> {
      const conn: PoolClient = await pool.connect();
      try {
        await conn.query('BEGIN');
        const client: SqlClient = {
          query: async <T>(sql: string, params?: unknown[]) => {
            const res = await conn.query(sql, params);
            return { rows: res.rows as T[] };
          },
        };
        const result = await fn(client);
        await conn.query('COMMIT');
        return result;
      } catch (err) {
        await conn.query('ROLLBACK').catch(() => undefined);
        throw err;
      } finally {
        conn.release();
      }
    },
  };
}

let sharedTransactor: SqlTransactor | null = null;

/**
 * Lazily creates the pool so routes that never touch the assistant do not need
 * the connection string. Uses the direct (non-PgBouncer-flagged) Postgres URL.
 */
export function getAssistantDb(): SqlTransactor {
  if (sharedTransactor) return sharedTransactor;

  const connectionString =
    process.env['ASSISTANT_DATABASE_URL'] ?? process.env['DIRECT_DATABASE_URL'];
  if (!connectionString) {
    throw new Error('ASSISTANT_DATABASE_URL or DIRECT_DATABASE_URL must be set');
  }

  const ca = process.env['ASSISTANT_DB_SSL_CA'];
  const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(connectionString);

  const pool = new Pool({
    connectionString,
    max: Number(process.env['ASSISTANT_DB_POOL_MAX'] ?? 3),
    idleTimeoutMillis: 10_000,
    // Supabase requires TLS. Provide ASSISTANT_DB_SSL_CA (the project's CA
    // certificate) in production to enable full certificate verification.
    ssl: isLocal ? false : ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
  });

  sharedTransactor = poolTransactor(pool);
  return sharedTransactor;
}
