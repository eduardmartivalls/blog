import matter from 'gray-matter';

const files = import.meta.glob('/src/posts/*.md', {
  query: '?raw',
  import: 'default',
  eager: true
}) as Record<string, string>;

export function getPostBySlug(slug: string) {
  if (!/^[a-z0-9-]+$/i.test(slug)) return null;
  const raw = files[`/src/posts/${slug}.md`];
  if (!raw) return null;
  const { data, content } = matter(raw);
  const d = data.date ? new Date(data.date) : null;
  const date = d && !Number.isNaN(d.getTime()) ? d.toISOString() : null;
  return { slug, title: String(data.title ?? slug), date, content };
}

export function postExists(slug: string): boolean {
  return Boolean(files[`/src/posts/${slug}.md`]);
}

