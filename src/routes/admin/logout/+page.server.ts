import { redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { COOKIE_NAME } from '#lib/server/auth.ts';

export const actions: Actions = {
  default: async ({ cookies }) => {
    cookies.delete(COOKIE_NAME, { path: '/' });
    redirect(303, '/admin/login');
  }
};

