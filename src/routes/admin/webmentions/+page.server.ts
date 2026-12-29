import type { PageServerLoad, Actions } from './$types';
import { getDb } from '#lib/server/db/index.ts';
import { webmentions } from '#lib/server/db/schema.ts';
import { and, desc, eq, sql } from 'drizzle-orm';
import { fail } from '@sveltejs/kit';

export const load: PageServerLoad = async () => ({
  // Primer les pendents i, dins de cada grup, les més noves
  webmentions: await getDb().select().from(webmentions)
    .orderBy(sql`${webmentions.status} = 'pending' DESC`, desc(webmentions.receivedAt))
    .limit(100)
});

function ids(f: FormData) {
  const id = Number(f.get('id'));
  const revision = Number(f.get('revision'));
  return Number.isInteger(id) && Number.isInteger(revision) ? { id, revision } : null;
}

const match = (k: { id: number; revision: number }) =>
  and(eq(webmentions.id, k.id), eq(webmentions.revision, k.revision));

const stale = () => fail(409, { error: 'La menció ha canviat; recarrega la pàgina.' });
const invalid = () => fail(400, { error: 'Dades invàlides' });

async function patch(k: { id: number; revision: number }, values: Record<string, string>) {
  const rows = await getDb().update(webmentions)
    .set({ ...values, revision: sql`${webmentions.revision} + 1` })
    .where(match(k))
    .returning({ id: webmentions.id });
  return rows.length ? { success: true } : stale();
}

export const actions: Actions = {
  updateStatus: async ({ request }) => {
    const f = await request.formData();
    const k = ids(f);
    const status = f.get('status')?.toString() ?? '';
    if (!k || !['pending', 'approved', 'spam', 'rejected'].includes(status)) return invalid();
    return patch(k, { status });
  },

  updateContent: async ({ request }) => {
    const f = await request.formData();
    const k = ids(f);
    const content = f.get('content')?.toString();
    if (!k || content === undefined) return invalid();
    return patch(k, { editedContent: content });
  },

  delete: async ({ request }) => {
    const k = ids(await request.formData());
    if (!k) return invalid();
    const rows = await getDb().delete(webmentions).where(match(k))
      .returning({ id: webmentions.id });
    return rows.length ? { success: true } : stale();
  }
};

