import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config({ path: fileURLToPath(new URL('../../.env.local', import.meta.url)) });
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required in production. Refusing to use local JSON storage.');
}

const databasePath = process.env.TECHZONE_DB_PATH
  ? resolve(process.env.TECHZONE_DB_PATH)
  : fileURLToPath(new URL('../data/db.json', import.meta.url));
const dataDirectory = dirname(databasePath);
const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, max: 10, connectionTimeoutMillis: 10000 })
  : null;
let schemaReady;
let writeQueue = Promise.resolve();

async function ensureSchema() {
  if (!pool) return;
  schemaReady ||= pool.query(`
    CREATE TABLE IF NOT EXISTS techzone_app_state (
      id SMALLINT PRIMARY KEY CHECK (id = 1),
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `).then(() => undefined).catch(error => {
    schemaReady = undefined;
    throw error;
  });
  await schemaReady;
}

async function writeFileDb(db) {
  await mkdir(dataDirectory, { recursive: true });
  await writeFile(databasePath, `${JSON.stringify(db, null, 2)}\n`, 'utf8');
}

function serializeWrite(operation) {
  const result = writeQueue.then(operation);
  writeQueue = result.then(() => undefined, () => undefined);
  return result;
}

export function usesPostgres() {
  return Boolean(pool);
}

export async function initializeDatabase() {
  if (!pool) {
    await mkdir(dataDirectory, { recursive: true });
    return;
  }
  await ensureSchema();
  await pool.query('SELECT 1');
}

export async function readDb() {
  if (!pool) {
    await mkdir(dataDirectory, { recursive: true });
    const db = JSON.parse(await readFile(databasePath, 'utf8'));
    addLegacyProductVersions(db);
    return db;
  }

  await ensureSchema();
  const { rows } = await pool.query('SELECT data FROM techzone_app_state WHERE id = 1');
  if (!rows.length) {
    throw new Error('Shared database has no TechZone data yet. Import the existing JSON data or run the seed command once.');
  }
  const db = rows[0].data;
  addLegacyProductVersions(db);
  return db;
}

function addLegacyProductVersions(db) {
  for (const product of db.products || []) product.updatedAt ||= 'legacy';
}

export function writeDb(db) {
  if (pool) {
    return ensureSchema().then(() => pool.query(
      `INSERT INTO techzone_app_state (id, data)
       VALUES (1, $1::jsonb)
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()`,
      [JSON.stringify(db)]
    ));
  }
  return serializeWrite(() => writeFileDb(db));
}

export async function initializeDb(db) {
  if (pool) {
    await ensureSchema();
    const { rowCount } = await pool.query(
      'INSERT INTO techzone_app_state (id, data) VALUES (1, $1::jsonb) ON CONFLICT (id) DO NOTHING',
      [JSON.stringify(db)]
    );
    return rowCount === 1;
  }

  return serializeWrite(async () => {
    try {
      await readFile(databasePath, 'utf8');
      return false;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await writeFileDb(db);
      return true;
    }
  });
}

export function updateDb(update) {
  if (!pool) {
    return serializeWrite(async () => {
      const db = await readDb();
      const result = await update(db);
      await writeFileDb(db);
      return result;
    });
  }

  return (async () => {
    await ensureSchema();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        'SELECT data FROM techzone_app_state WHERE id = 1 FOR UPDATE'
      );
      if (!rows.length) {
        throw new Error('Shared database has no TechZone data yet. Import the existing JSON data or run the seed command once.');
      }
      const db = rows[0].data;
      addLegacyProductVersions(db);
      const result = await update(db);
      await client.query(
        'UPDATE techzone_app_state SET data = $1::jsonb, updated_at = NOW() WHERE id = 1',
        [JSON.stringify(db)]
      );
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  })();
}

export async function closeDatabase() {
  if (pool) await pool.end();
}
