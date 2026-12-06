import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

/** Open external links from the Markdown preview in a new browser tab. */
function rehypeExternalLinks() {
  const visit = (node) => {
    if (node.type === 'element' && node.tagName === 'a') {
      const href = String(node.properties?.href ?? '');
      if (/^https?:\/\//.test(href)) {
        node.properties.target = '_blank';
        node.properties.rel = ['noopener', 'noreferrer'];
      }
    }
    node.children?.forEach(visit);
  };
  return (tree) => visit(tree);
}

export default defineConfig({
  // Canonical host: dps.codes 301-redirects here.
  site: 'https://www.dps.codes',
  // Clean, shareable section URLs: /experience (served from experience.html).
  trailingSlash: 'never',
  build: { format: 'file' },
  markdown: {
    // VS Code's own default dark syntax theme.
    shikiConfig: { theme: 'dark-plus' },
    rehypePlugins: [rehypeExternalLinks],
  },
  integrations: [sitemap()],
});
