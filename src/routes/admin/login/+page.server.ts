import { redirect, fail } from '@sveltejs/kit';
import type { Actions } from './$types';
import { env } from 'cloudflare:workers';
import { COOKIE_NAME, COOKIE_MAX_AGE, createSession, timingSafeEqual } from '#lib/server/auth.ts';

const attempts = new Map<string, number[]>();
function tooMany(ip: string): boolean {
  const now = Date.now();
  const arr = (attempts.get(ip) ?? []).filter((t) => now - t < 60_000);
  arr.push(now);
  attempts.set(ip, arr);
  if (attempts.size > 10_000) attempts.clear();
  return arr.length > 5;
}

export const actions: Actions = {
  default: async ({ request, cookies }) => {
    const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
    if (tooMany(ip)) return fail(429, { error: 'Massa intents; espera un minut.' });

    const token = (await request.formData()).get('token')?.toString() ?? '';
    if (!env.ADMIN_TOKEN || !timingSafeEqual(token, env.ADMIN_TOKEN))
      return fail(401, { error: 'Token incorrecte' });

    cookies.set(COOKIE_NAME, await createSession(), {
      path: '/', httpOnly: true, secure: true, sameSite: 'lax', maxAge: COOKIE_MAX_AGE
    });
    redirect(303, '/admin/webmentions');
  }
};
