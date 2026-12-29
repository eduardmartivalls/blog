import { drizzle } from 'drizzle-orm/d1';
import { env } from 'cloudflare:workers';
import * as schema from './schema';

export function getDb() {
  if (!env.DB) throw new Error('D1 binding "DB" no trobat');
  return drizzle(env.DB, { schema });
}

