import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '#lib/server/db/index.ts';
import { webmentions } from '#lib/server/db/schema.ts';
import { mf2 } from 'microformats-parser';
import { canonicalize, targetSlug } from '#lib/server/config.ts';
import { postExists } from '#lib/server/posts.ts';
import { initialStatus } from '#lib/server/spam.ts';
import { sql, and, eq, notInArray } from 'drizzle-orm';

const MAX_BYTES = 64 * 1024;

class SourceError extends Error {}

const hits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 10_000) hits.clear();
  return arr.length > 10;
}

export const POST: RequestHandler = async ({ request }) => {
  if (typeof HTMLRewriter === 'undefined') {
    return json({ error: 'Cal el runtime de Workers: usa `vite preview`.' }, { status: 503 });
  }

  const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
  if (rateLimited(ip)) return json({ error: 'Massa peticions' }, { status: 429 });

  const ct = request.headers.get('content-type') ?? '';
  if (!ct.includes('application/x-www-form-urlencoded'))
    return json({ error: 'Content-Type invàlid' }, { status: 400 });

  const form = await request.formData();
  const source = form.get('source')?.toString();
  const target = form.get('target')?.toString();
  if (!source || !target) return json({ error: 'Falten source o target' }, { status: 400 });

  let sourceUrl: URL, targetUrl: URL;
  try {
    sourceUrl = new URL(source);
    targetUrl = new URL(target);
  } catch {
    return json({ error: 'URL mal formada' }, { status: 400 });
  }
  if (!/^https?:$/.test(sourceUrl.protocol))
    return json({ error: 'Protocol no permès' }, { status: 400 });
  sourceUrl.hash = '';
  if (canonicalize(sourceUrl.href) === canonicalize(targetUrl.href))
    return json({ error: 'source == target' }, { status: 400 });

  const slug = targetSlug(target);
  if (!slug || !postExists(slug))
    return json({ error: 'Target no és un post existent' }, { status: 400 });

  try {
    await processWebmention(sourceUrl.href, canonicalize(target));
    return json({ status: 'accepted' }, { status: 202 });
  } catch (e) {
    console.error('Webmention error:', e);
    const status = e instanceof SourceError ? 400 : 500;
    return json({ error: status === 400 ? 'Origen invàlid' : 'Error intern' }, { status });
  }
};

async function processWebmention(source: string, target: string) {
  let response: Response;
  try {
    response = await fetch(source, { redirect: 'follow', signal: AbortSignal.timeout(5000) });
  } catch {
    throw new SourceError('Origen inaccessible');
  }

  if (response.status === 410) return removeMention(source, target);
  if (!response.ok) throw new SourceError(`Origen: ${response.status}`);
  if (!(response.headers.get('content-type') ?? '').includes('text/html'))
    throw new SourceError('Origen no és HTML');

  let html: string;
  try {
    html = await readLimited(response, MAX_BYTES);
  } catch (e) {
    if (e instanceof SourceError) throw e;
    throw new SourceError("No s'ha pogut llegir l'origen");
  }
  const baseUrl = response.url;

  let linked = false;
  await new HTMLRewriter()
    .on('a[href], img[src], video[src], audio[src], iframe[src]', {
      element(el) {
        const raw = el.getAttribute('href') ?? el.getAttribute('src');
        if (!raw) return;
        try {
          if (canonicalize(new URL(raw, baseUrl).href) === target) linked = true;
        } catch { /* URL invàlida */ }
      }
    })
    .transform(new Response(html, { headers: { 'content-type': 'text/html' } }))
    .arrayBuffer();

  if (!linked) return removeMention(source, target);

  const parsed = mf2(html, { baseUrl });
  const flat = (items: any[]): any[] => items.flatMap((x) => [x, ...flat(x.children ?? [])]);
  const entries = flat(parsed.items).filter((i) => i.type?.includes('h-entry'));

  const sourceCanon = canonicalize(source, { keepQuery: true });
  let entry = entries[0];
  for (const e of entries) {
    try {
      const urls = (e.properties?.url ?? [])
        .map((u: any) => str(u))
        .filter(Boolean)
        .map((u: string) => canonicalize(new URL(u, baseUrl).href, { keepQuery: true }));
      if (urls.includes(sourceCanon)) { entry = e; break; }
    } catch { /* salta aquesta entrada */ }
  }

  const author = entry?.properties?.author?.[0] as any;
  const content: string = entry?.properties?.content?.[0]?.value ?? '';
  const authorName =
    (typeof author === 'string' ? author : str(author?.properties?.name?.[0])) ?? 'Anònim';
  const authorUrl = web(author?.properties?.url?.[0], baseUrl);
  const authorPhoto = web(str(author?.properties?.photo?.[0]), baseUrl);

  const refs = (prop: string) =>
    (entry?.properties?.[prop] ?? []).flatMap((v: any) => {
      const vals = typeof v === 'string' ? [v] : [v.value, ...(v.properties?.url ?? [])];
      return vals.filter(Boolean).map((u: string) => {
        try { return canonicalize(new URL(u, baseUrl).href); } catch { return null; }
      });
    });

  let mentionType = 'mention';
  if (refs('like-of').includes(target)) mentionType = 'like';
  else if (refs('repost-of').includes(target)) mentionType = 'repost';
  else if (refs('in-reply-to').includes(target)) mentionType = 'comment';

  const status = await initialStatus(source, target);
  if (!status) throw new SourceError('Quota esgotada per a aquest origen');

  await getDb()
    .insert(webmentions)
    .values({
      source, target, authorName, authorUrl, authorPhoto, content, mentionType,
      status, revision: 1, receivedAt: new Date()
    })
    .onConflictDoUpdate({
      target: [webmentions.source, webmentions.target],
      set: {
        authorName, authorUrl, authorPhoto, content, mentionType,
        revision: sql`${webmentions.revision} + 1`,
        status: sql`CASE WHEN ${webmentions.status} IN ('spam','rejected')
          THEN ${webmentions.status} ELSE 'pending' END`,
        editedContent: sql`CASE WHEN ${webmentions.content} IS excluded.content
          THEN ${webmentions.editedContent} ELSE NULL END`,
        receivedAt: new Date()
      },
      setWhere: sql`${webmentions.content} IS NOT excluded.content
        OR ${webmentions.mentionType} IS NOT excluded.mention_type
        OR ${webmentions.authorName} IS NOT excluded.author_name
        OR ${webmentions.authorUrl} IS NOT excluded.author_url
        OR ${webmentions.authorPhoto} IS NOT excluded.author_photo`
    });
}

async function removeMention(source: string, target: string) {
  await getDb().delete(webmentions).where(and(
    eq(webmentions.source, source),
    eq(webmentions.target, target),
    notInArray(webmentions.status, ['spam', 'rejected'])
  ));
}

async function readLimited(response: Response, maxBytes: number): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new SourceError('Resposta massa gran');
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { merged.set(c, off); off += c.byteLength; }

  const charset = /charset\s*=\s*"?([^";\s]+)/i
    .exec(response.headers.get('content-type') ?? '')?.[1];
  let decoder: TextDecoder;
  try { decoder = new TextDecoder(charset ?? 'utf-8'); }
  catch { decoder = new TextDecoder(); }
  return decoder.decode(merged);
}

function str(v: any): string | null {
  return typeof v === 'string' ? v : v?.value ?? null;
}

function web(u: any, base: string): string | null {
  const s = str(u);
  if (!s) return null;
  try {
    const abs = new URL(s, base).href;
    return /^https?:\/\//i.test(abs) ? abs : null;
  } catch { return null; }
}

