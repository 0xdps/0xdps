import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';

// Each portfolio "file" is a real Markdown document: rendered as the VS Code-style
// preview, and shown verbatim (syntax-highlighted) in the source view.
const sections = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/sections' }),
});

export const collections = { sections };
