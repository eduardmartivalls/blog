import { defineWorker, bindings } from '@cloudflare/config';

export default {
  worker: defineWorker({
    name: 'blog',
    compatibilityDate: '2026-12-01',
    compatibilityFlags: ['nodejs_compat'],
    env: {
      DB: bindings.d1({ name: 'webmentions-db', id: '63d11ffc-cdae-4209-8481-91feb9659850' }),
      ADMIN_TOKEN: bindings.secret()
    }
  })
};

