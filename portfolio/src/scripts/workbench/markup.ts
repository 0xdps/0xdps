// Markup + rules shared by the server render (Astro) and the client runtime, so
// what the server paints first is exactly what the client would build.
import { codicon, fileIcon } from '../../icons/icon';
import { editorName } from '../../data/portfolioFiles';

export interface TabView {
  id: string;
  active: boolean;
  /** Preview ("italic") tab: replaced by the next file opened in preview. */
  preview: boolean;
}

export function tabHtml(tab: TabView): string {
  const name = editorName(tab.id);
  const cls = ['tab', tab.active && 'is-active', tab.preview && 'is-preview'].filter(Boolean).join(' ');
  return `<div class="${cls}" role="tab" aria-selected="${tab.active}" data-tab-id="${tab.id}" title="${tab.id === 'welcome' ? 'Welcome' : `0xdps/${name}`}">`
    + fileIcon(name)
    + `<span class="tab-label">${name}</span>`
    + `<button class="tab-close" aria-label="Close ${name}" title="Close (⌥⌘W)">${codicon('close')}</button>`
    + `</div>`;
}

export type EditorKind = 'markdown' | 'pdf' | 'welcome' | 'notfound' | 'none';
export type ViewMode = 'preview' | 'source' | 'split';

export function kindOf(id: string | null): EditorKind {
  if (!id) return 'none';
  if (id === 'welcome') return 'welcome';
  if (id === 'not-found') return 'notfound';
  if (id === 'resume') return 'pdf';
  return 'markdown';
}

/** Which editor actions (tab bar, right) are shown for the active editor. */
export function actionVisible(action: string, kind: EditorKind, mode: ViewMode): boolean {
  switch (action) {
    case 'show-source': return kind === 'markdown' && mode === 'preview';
    case 'show-preview': return kind === 'markdown' && mode === 'source';
    case 'split': return kind === 'markdown';
    case 'download': return kind === 'pdf';
    case 'copy-link': return kind === 'markdown' || kind === 'pdf' || kind === 'welcome';
    case 'more': return kind !== 'none';
    default: return false;
  }
}

export const EDITOR_ACTIONS = [
  { id: 'show-source', icon: 'go-to-file', title: 'Show Source', wide: false },
  { id: 'show-preview', icon: 'open-preview', title: 'Open Preview (⇧⌘V)', wide: false },
  { id: 'split', icon: 'split-horizontal', title: 'Open Preview to the Side (⌘K V)', wide: true },
  { id: 'download', icon: 'cloud-download', title: 'Download PDF', wide: false },
  { id: 'copy-link', icon: 'link', title: 'Copy Link', wide: false },
  { id: 'more', icon: 'ellipsis', title: 'More Actions…', wide: false },
] as const;
