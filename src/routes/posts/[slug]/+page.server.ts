import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getPostBySlug } from '#lib/server/posts.ts';
import { getDb } from '#lib/server/db/index.ts';
import { webmentions } from '#lib/server/db/schema.ts';
import { and, desc, eq } from 'drizzle-orm';
import { SITE, canonicalize } from '#lib/server/config.ts';
import { marked } from 'marked';

export const load: PageServerLoad = async ({ params }) => {
  const post = getPostBySlug(params.slug);
  if (!post) error(404, 'Post no trobat');

  const target = canonicalize(`${SITE}/posts/${params.slug}`);
  const newest = await getDb().select().from(webmentions)
    .where(and(eq(webmentions.target, target), eq(webmentions.status, 'approved')))
    .orderBy(desc(webmentions.receivedAt))
    .limit(100);

  return {
    post: { ...post, html: await marked.parse(post.content) },
    mentions: newest.reverse()
  };
};

