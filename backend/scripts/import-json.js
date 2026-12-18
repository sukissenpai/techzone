import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { closeDatabase, initializeDatabase, initializeDb, usesPostgres, writeDb } from '../utils/db.js';

async function main() {
  if (!usesPostgres()) {
    throw new Error('Set DATABASE_URL to a shared PostgreSQL database before importing data.');
  }

  const args = process.argv.slice(2);
  const replaceExisting = args.includes('--replace');
  const source = args.find(argument => argument !== '--replace');
  const sourcePath = resolve(source || fileURLToPath(new URL('../data/db.json', import.meta.url)));
  const database = JSON.parse(await readFile(sourcePath, 'utf8'));
  if (!database || typeof database !== 'object' || !Array.isArray(database.products)) {
    throw new Error('The JSON file does not contain a valid TechZone database.');
  }

  for (const product of database.products) {
    product.status ||= 'active';
    product.updatedAt ||= new Date().toISOString();
  }
  database.sessions = [];

  await initializeDatabase();
  if (replaceExisting) {
    await writeDb(database);
  } else if (!await initializeDb(database)) {
    throw new Error('The shared database already contains data. Back it up and pass --replace to overwrite it.');
  }

  console.log(`Imported ${database.products.length} products and ${(database.orders || []).length} orders from ${sourcePath}.`);
}

try {
  await main();
} finally {
  await closeDatabase();
}
