// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  site: 'https://lavawriting.com',
  integrations: [sitemap({ filter: (page) => !page.includes('/404') })],
  server: { port: 4321 },
  devToolbar: { enabled: false },
});
