// Tiny icon helpers usable on the server and in the browser. The SVG data lives in a
// single inline sprite (IconSprite.astro), so the client bundle stays small.
import type { CodiconName } from './codicons';

export type { CodiconName };

/** A codicon, drawn from the page's inline sprite. */
export function codicon(name: CodiconName, size = 16, className = ''): string {
  const cls = ['codicon', `codicon-${name}`, className].filter(Boolean).join(' ');
  return `<svg class="${cls}" width="${size}" height="${size}" aria-hidden="true"><use href="#ci-${name}"/></svg>`;
}

/** File-type icons in the style of VS Code's default "Seti" file icon theme. */
export type FileKind = 'markdown' | 'readme' | 'pdf' | 'welcome' | 'default';

export function fileKindOf(name: string): FileKind {
  if (name === 'Welcome') return 'welcome';
  if (/^readme/i.test(name)) return 'readme';
  if (name.endsWith('.md')) return 'markdown';
  if (name.endsWith('.pdf')) return 'pdf';
  return 'default';
}

export function fileIcon(name: string, size = 16): string {
  const kind = fileKindOf(name);
  return `<svg class="file-icon file-icon-${kind}" width="${size}" height="${size}" aria-hidden="true"><use href="#fi-${kind}"/></svg>`;
}
