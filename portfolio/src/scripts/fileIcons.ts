// Markup shared by the server render (Astro) and the client runtime, so a
// server-rendered tab is identical to one the client builds later.

const PDF_ICON = (size: number) => `
  <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#e74c3c" stroke-width="2">
    <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
    <polyline points="14 2 14 8 20 8"/>
    <path d="M9 13h6M9 17h3M9 9h1"/>
  </svg>`;

const DOC_ICON = (size: number) => `
  <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#58a6ff" stroke-width="2">
    <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
    <polyline points="14 2 14 8 20 8"/>
  </svg>`;

export const fileIconSvg = (isPdf: boolean, size: number) => (isPdf ? PDF_ICON(size) : DOC_ICON(size));

export interface TabView {
  id: string;
  name: string;
  active: boolean;
  unsaved: boolean;
}

/** Inner HTML of one editor tab (the wrapper `.tab-item` is created by the caller). */
export function tabInnerHtml(tab: TabView): string {
  return `
    <span class="tab-icon">${fileIconSvg(tab.id === 'resume', 13)}</span>
    <span class="tab-name">${tab.name}</span>
    ${tab.unsaved ? '<span class="tab-dot" title="Unsaved">●</span>' : ''}
    <button class="tab-close" aria-label="Close ${tab.name}">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
        <line x1="18" y1="6" x2="6" y2="18"/>
        <line x1="6" y1="6" x2="18" y2="18"/>
      </svg>
    </button>`;
}

/** Full HTML of one editor tab, for server rendering. */
export function tabHtml(tab: TabView): string {
  return `<div class="tab-item${tab.active ? ' active' : ''}" data-tab-id="${tab.id}">${tabInnerHtml(tab)}</div>`;
}
