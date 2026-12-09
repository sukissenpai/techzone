import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const databasePath = fileURLToPath(new URL('../data/db.json', import.meta.url));
const dataDirectory = fileURLToPath(new URL('../data/', import.meta.url));
let writeQueue = Promise.resolve();

export async function readDb() {
  await mkdir(dataDirectory, { recursive: true });
  return JSON.parse(await readFile(databasePath, 'utf8'));
}

export function writeDb(db) {
  writeQueue = writeQueue.then(() => writeFile(databasePath, `${JSON.stringify(db, null, 2)}\n`, 'utf8'));
  return writeQueue;
}
