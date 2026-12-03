import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb } from '../lib/db.ts';
import { seed } from '../lib/seed.ts';

const here = dirname(fileURLToPath(import.meta.url));
const db = createDb(process.env.DATABASE_FILE || resolve(here, '../data/vortek.sqlite'));
const result = seed(db);
console.log('[vortek] seed complete', result);
db.close();
