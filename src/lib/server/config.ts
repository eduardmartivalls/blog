export const SITE = 'https://blog.eduardmartivalls.workers.dev';

export function canonicalize(u: string, { keepQuery = false } = {}): string {
  const url = new URL(u);
  if (!keepQuery) url.search = '';
  url.hash = '';
  url.pathname = url.pathname.replace(/\/+$/, '') || '/';
  return url.toString();
}

export function targetSlug(target: string): string | null {
  const url = new URL(canonicalize(target));
  if (url.origin !== new URL(SITE).origin) return null;
  const m = url.pathname.match(/^\/posts\/([a-z0-9-]+)$/i);
  return m ? m[1] : null;
}

