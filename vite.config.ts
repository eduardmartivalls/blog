import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import adapter from '@sveltejs/adapter-cloudflare';
import { mdsvex } from 'mdsvex';

export default defineConfig({
  plugins: [
    sveltekit({
      adapter: adapter(),
      extensions: ['.svelte', '.md', '.svx'],
      preprocess: [mdsvex({ extensions: ['.md', '.svx'] })],
      // Permet el POST extern a /webmention. La resta es protegeix al hook.
      csrf: { trustedOrigins: ['*'] }
    })
  ]
});

