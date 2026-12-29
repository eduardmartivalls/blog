import type { Handle } from '@sveltejs/kit/hooks';
import { COOKIE_NAME, verifySession } from '#lib/server/auth.ts';

export const handle: Handle = async ({ event, resolve }) => {
  const { request, url, cookies } = event;

  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    const origin = request.headers.get('origin');
    if (url.pathname !== '/webmention' && origin !== url.origin)
      return new Response('Prohibit', { status: 403 });
  }

  const isAdmin = event.route.id?.startsWith('/admin');
  const isLogin = event.route.id === '/admin/login';
  if (isAdmin && !isLogin && !(await verifySession(cookies.get(COOKIE_NAME))))
    return new Response('No autoritzat', { status: 401 });

  return resolve(event);
};

