import { and, eq, sql } from 'drizzle-orm';
import { getDb } from './db/index.ts';
import { webmentions } from './db/schema.ts';

const MAX_PENDING = 5;
const MAX_TOTAL = 20;

const page = (u: string) => {
  const url = new URL(u);
  return url.origin + url.pathname.replace(/\/+$/, '');
};

/** Estat inicial d'una menció, o null si l'origen ha esgotat la quota. */
export async function initialStatus(source: string, target: string) {
  const prefix = new URL(source).origin + '/';
  // substr i no LIKE: D1 limita la llargada dels patrons LIKE
  const rows = await getDb()
    .select({ source: webmentions.source, status: webmentions.status })
    .from(webmentions)
    .where(and(
      eq(webmentions.target, target),
      sql`substr(${webmentions.source}, 1, length(${prefix})) = ${prefix}`
    ));

  if (rows.some((r) => r.source === source)) return 'pending'; // ja existeix: l'upsert decideix
  if (rows.length >= MAX_TOTAL) return null;
  if (rows.some((r) => r.status === 'spam' && page(r.source) === page(source))) return 'spam';
  if (rows.filter((r) => r.status === 'pending').length >= MAX_PENDING) return null;
  return 'pending';
}
