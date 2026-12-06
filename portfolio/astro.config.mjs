import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  // Canonical host: dps.codes 301-redirects here.
  site: 'https://www.dps.codes',
  // Clean, shareable section URLs: /experience (served from experience.html).
  trailingSlash: 'never',
  build: { format: 'file' },
  integrations: [sitemap()],
});
