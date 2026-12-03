import { rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb } from '../lib/db.ts';
import { seed } from '../lib/seed.ts';

const here = dirname(fileURLToPath(import.meta.url));
const file = process.env.DATABASE_FILE || resolve(here, '../data/vortek.sqlite');

for (const suffix of ['', '-wal', '-shm']) {
  rmSync(`${file}${suffix}`, { force: true });
}
const db = createDb(file);
const result = seed(db);
console.log(`[vortek] database reset at ${file}`);
console.log(`[vortek] super admin: ${result.adminEmail}`);
console.log(`[vortek] tester: ${result.testerEmail}`);
db.close();
