import { readFileSync } from 'fs';
import { join } from 'path';
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import type { SqlClient, SqlTransactor } from '../../src/lib/assistant/tenant-db';

export const TENANT_A = '11111111-1111-4111-8111-111111111111';
export const TENANT_B = '22222222-2222-4222-8222-222222222222';

const ROOT = join(__dirname, '..', '..', '..', '..');

/**
 * Real Postgres (compiled to WASM) with pgvector, running the production
 * migration file. Connects as a superuser, exactly like the Supabase
 * `postgres` user, so RLS is only enforced after SET LOCAL ROLE.
 */
export async function createTestDb(): Promise<{ pg: PGlite; db: SqlTransactor }> {
  const pg = await PGlite.create({ extensions: { vector } });
  await pg.exec(readFileSync(join(__dirname, '..', 'fixtures', 'base-schema.sql'), 'utf8'));
  await pg.exec(readFileSync(join(ROOT, 'packages', 'db', 'migrations', '006_catalogue_assistant.sql'), 'utf8'));
  await seed(pg);

  const db: SqlTransactor = {
    transaction: <R>(fn: (client: SqlClient) => Promise<R>) =>
      pg.transaction(async (tx) =>
        fn({
          query: async <T>(sql: string, params?: unknown[]) => {
            const res = await tx.query<T>(sql, params as unknown[]);
            return { rows: res.rows };
          },
        }),
      ),
  };
  return { pg, db };
}

async function seed(pg: PGlite): Promise<void> {
  await pg.exec(`
    INSERT INTO tenant VALUES
      ('${TENANT_A}', 'lagos-kicks', 'Lagos Kicks'),
      ('${TENANT_B}', 'abuja-soles', 'Abuja Soles');

    INSERT INTO brand VALUES ('b-jordan', 'Jordan', 'jordan'), ('b-nike', 'Nike', 'nike'),
      ('b-custom-a', 'Custom (Lagos Kicks)', 'custom-11111111'),
      ('b-custom-b', 'Custom (Abuja Soles)', 'custom-22222222');
    INSERT INTO model VALUES
      ('m-aj4', 'b-jordan', 'Air Jordan 4', 'AJ4', 'AJ4'),
      ('m-dunk', 'b-nike', 'Dunk Low', 'Dunk', 'DD1391'),
      ('m-custom-a', 'b-custom-a', 'Default', 'Custom', 'CUSTOM'),
      ('m-custom-b', 'b-custom-b', 'Default', 'Custom', 'CUSTOM');
    INSERT INTO colorway VALUES
      ('c-thunder', 'm-aj4', 'Thunder', 'DH6927-017', '2023', 'RETRO'),
      ('c-military', 'm-aj4', 'Military Black', 'DH6927-111', '2022', 'RETRO'),
      ('c-panda', 'm-dunk', 'Panda', 'DD1391-100', '2021', 'GENERAL_RELEASE'),
      ('c-custom-a', 'm-custom-a', 'Vintage Tee Black', 'custom-11111111-vintage-tee', '2026', 'GENERAL_RELEASE'),
      ('c-custom-b', 'm-custom-b', 'Secret Collab Hoodie', 'custom-22222222-secret-collab', '2026', 'GENERAL_RELEASE');

    INSERT INTO pair ("id", "tenantId", "colorwayId", "sourceId", "internalRef", "sizeUs",
                      "conditionGrade", "conditionScore", "costPrice", "askingPrice", "status") VALUES
      ('a1', '${TENANT_A}', 'c-thunder',  's', 'JD4-THUNDER-100-001', 10.0, 'DS',   10, 250000, 420000, 'AVAILABLE'),
      ('a2', '${TENANT_A}', 'c-thunder',  's', 'JD4-THUNDER-100-002', 10.0, 'DS',   10, 255000, 440000, 'AVAILABLE'),
      ('a3', '${TENANT_A}', 'c-thunder',  's', 'JD4-THUNDER-105-001', 10.5, 'VNDS',  9, 230000, 380000, 'AVAILABLE'),
      ('a4', '${TENANT_A}', 'c-military', 's', 'JD4-MILITARY-090-001', 9.0, 'DS',   10, 300000, 510000, 'SOLD'),
      ('a5', '${TENANT_A}', 'c-panda',    's', 'NKDUNK-PANDA-095-001', 9.5, 'DS',   10, 90000,  160000, 'AVAILABLE'),
      ('b1', '${TENANT_B}', 'c-thunder',  's', 'JD4-THUNDER-100-001', 10.0, 'DS',   10, 999999, 999999, 'AVAILABLE'),
      ('b2', '${TENANT_B}', 'c-military', 's', 'JD4-MILITARY-100-001', 10.0, 'DS',  10, 777777, 888888, 'AVAILABLE'),
      ('a6', '${TENANT_A}', 'c-custom-a', 's', 'CUSTOM-TEE-001', 9.0, 'NEW', 10, 5000, 15000, 'AVAILABLE'),
      ('b3', '${TENANT_B}', 'c-custom-b', 's', 'CUSTOM-HOOD-001', 9.0, 'NEW', 10, 9000, 30000, 'AVAILABLE');
  `);
}
