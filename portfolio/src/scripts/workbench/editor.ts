// The editor area: tabs (preview + pinned), routing (one URL per file),
// Markdown preview / source / split views, breadcrumbs, outline, deep links.
import { tabHtml, kindOf, actionVisible, type ViewMode } from './markup';
import {
  portfolioFiles, fileHref, fileIdFromPath, pageTitle, editorName, languageOf,
  SITE_NAME, RESUME_PDF, NOT_FOUND_ID, WELCOME_ID,
} from '../../data/portfolioFiles';
import { codicon } from '../../icons/icon';
import { wsFile, escapeHtml, isPlainClick, prefersReducedMotion, store, type WsHeading } from './data';
import { minimapFor } from './minimap';
import { shareOrCopy, copyText, absoluteUrl, download } from './share';
import { closeDrawerOnMobile } from './layout';
import { log } from './output';

interface Tab {
  id: string;
  preview: boolean;
}

const tabs: Tab[] = [];
const mru: string[] = [];
let activeId: string | null = null;
const savedScroll = new Map<string, number[]>();
const changeListeners: Array<(id: string | null) => void> = [];

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];

export const onEditorChange = (fn: (id: string | null) => void) => changeListeners.push(fn);
export const getActive = () => activeId;
export const openTabIds = () => tabs.map(t => t.id);
export const recentIds = () => mru.filter(id => tabs.some(t => t.id === id));
export const paneOf = (id: string | null) => (id ? $(`.editor-pane[data-pane-id="${id}"]`) : null);
export const modeOf = (id: string | null = activeId): ViewMode => (paneOf(id)?.dataset.mode as ViewMode) || 'preview';
export const isOpen = (id: string) => tabs.some(t => t.id === id);

export function titleFor(id: string | null): string {
  if (id === NOT_FOUND_ID) return `File not found — ${SITE_NAME}`;
  return pageTitle(portfolioFiles.find(f => f.id === id) ?? null);
}

// ─── Opening, activating and closing editors ────────────────────────────────

interface OpenOptions {
  /** Open as a preview (italic) tab, replacing the current preview tab. */
  preview?: boolean;
  /** `#slug` to reveal. */
  hash?: string;
  history?: 'push' | 'replace' | 'none';
}

export function openEditor(id: string, { preview = false, hash = '', history = 'push' }: OpenOptions = {}): boolean {
  if (!paneOf(id)) return false;
  const existing = tabs.find(t => t.id === id);
  if (existing) {
    if (!preview) existing.preview = false;
  } else {
    const tab = { id, preview };
    const previewAt = preview ? tabs.findIndex(t => t.preview) : -1;
    if (previewAt >= 0) {
      const [old] = tabs.splice(previewAt, 1, tab);
      dropMru(old.id);
    } else {
      const at = activeId ? tabs.findIndex(t => t.id === activeId) + 1 : tabs.length;
      tabs.splice(at, 0, tab);
    }
  }
  activate(id, hash, history);
  return true;
}

function dropMru(id: string) {
  const i = mru.indexOf(id);
  if (i >= 0) mru.splice(i, 1);
}

function scrollersOf(id: string): HTMLElement[] {
  const pane = paneOf(id);
  return pane ? $$('.preview-view, .source-scroll, .welcome', pane) : [];
}

function activate(id: string, hash: string, history: OpenOptions['history']) {
  const prev = activeId;
  if (prev && prev !== id) savedScroll.set(prev, scrollersOf(prev).map(s => s.scrollTop));
  activeId = id;
  dropMru(id);
  mru.unshift(id);

  $$('.editor-pane').forEach(p => p.classList.toggle('is-active', p.dataset.paneId === id));
  $('#watermark')!.hidden = true;
  const pane = paneOf(id)!;
  const frame = $<HTMLIFrameElement>('iframe[data-src]', pane);
  if (frame && !frame.getAttribute('src')) frame.src = frame.dataset.src!;

  if (prev !== id) {
    const saved = savedScroll.get(id);
    scrollersOf(id).forEach((s, i) => { s.scrollTop = saved?.[i] ?? 0; });
  }
  renderTabs();
  updateChrome();
  if (modeOf(id) !== 'preview') minimapFor($('.source-view', pane)!)?.redraw();

  // URL + title. The 404 editor keeps whatever path was requested.
  if (history !== 'none') {
    const url = id === NOT_FOUND_ID ? location.pathname : fileHref(id) + hash;
    if (url !== location.pathname + location.hash) {
      window.history[history === 'replace' ? 'replaceState' : 'pushState']({ id }, '', url);
    }
  }
  document.title = titleFor(id);
  const announcer = $('#title-announcer');
  if (announcer) announcer.textContent = editorName(id);

  if (hash.length > 1) {
    const slug = decodeURIComponent(hash.slice(1));
    requestAnimationFrame(() => revealHeading(id, slug, { smooth: prev === id, flash: true }));
  }
  if (prev !== id) log(`Opened ${editorName(id)}`);
  changeListeners.forEach(fn => fn(id));
}

export function closeEditor(id: string) {
  const i = tabs.findIndex(t => t.id === id);
  if (i < 0) return;
  tabs.splice(i, 1);
  dropMru(id);
  savedScroll.delete(id);
  if (id !== activeId) return renderTabs();
  const next = recentIds()[0] ?? tabs[Math.min(i, tabs.length - 1)]?.id;
  if (next) activate(next, '', 'replace');
  else showEmpty();
}

export const closeOthers = (id: string) => openTabIds().filter(t => t !== id).forEach(closeEditor);
export const closeAll = () => openTabIds().forEach(closeEditor);
export const closeToTheRight = (id: string) => openTabIds().slice(openTabIds().indexOf(id) + 1).forEach(closeEditor);

export function pin(id: string) {
  const tab = tabs.find(t => t.id === id);
  if (tab?.preview) { tab.preview = false; renderTabs(); }
}
export const isPreviewTab = (id: string) => !!tabs.find(t => t.id === id)?.preview;

/** No editors open: VS Code's empty editor area with the watermark. */
function showEmpty() {
  activeId = null;
  $$('.editor-pane').forEach(p => p.classList.remove('is-active'));
  $('#watermark')!.hidden = false;
  renderTabs();
  updateChrome();
  if (location.pathname !== '/') window.history.replaceState({ id: null }, '', '/');
  document.title = titleFor(null);
  changeListeners.forEach(fn => fn(null));
}

function renderTabs() {
  const strip = $('#tabs')!;
  strip.innerHTML = tabs.map(t => tabHtml({ id: t.id, active: t.id === activeId, preview: t.preview })).join('');
  $$('.tab', strip).forEach(el => { el.tabIndex = el.classList.contains('is-active') ? 0 : -1; });
  const active = $('.tab.is-active', strip);
  if (active) {
    // Keep the active tab in view without scrolling any ancestor.
    const l = active.offsetLeft;
    const r = l + active.offsetWidth;
    if (l < strip.scrollLeft) strip.scrollLeft = l;
    else if (r > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = r - strip.clientWidth;
  }
  // Explorer selection follows the active editor.
  $$('.sidebar-view[data-view="explorer"] .tree-row[data-file-id]').forEach(row => {
    const on = row.dataset.fileId === activeId;
    row.classList.toggle('is-selected', on);
    if (on) row.setAttribute('aria-current', 'page'); else row.removeAttribute('aria-current');
  });
}

// ─── Chrome that depends on the active editor ───────────────────────────────

function updateChrome() {
  const kind = kindOf(activeId);
  const mode = kind === 'markdown' ? modeOf() : 'preview';
  $$('[data-editor-action]').forEach(b => {
    b.hidden = !actionVisible(b.dataset.editorAction!, kind, mode);
  });
  const split = $('[data-editor-action="split"]');
  if (split) {
    split.classList.toggle('is-active', mode === 'split');
    split.title = mode === 'split' ? 'Close Preview to the Side' : 'Open Preview to the Side (⌘K V)';
  }

  const lang = activeId ? languageOf(activeId) : '';
  const langEl = $('#status-language')!;
  langEl.textContent = lang;
  langEl.hidden = !lang;
  langEl.title = kind === 'markdown' ? (mode === 'preview' ? 'Show Source' : 'Open Preview') : 'Select Language Mode';
  $$('[data-text-only]').forEach(el => { el.hidden = kind !== 'markdown'; });
  const cursor = $('#status-cursor')!;
  cursor.hidden = !(kind === 'markdown' && mode !== 'preview');
  if (!cursor.hidden) {
    const pane = paneOf(activeId)!;
    cursor.textContent = `Ln ${pane.dataset.line ?? 1}, Col ${pane.dataset.col ?? 1}`;
  }

  const doc = wsFile(activeId);
  $$('[data-outline-for]').forEach(ul => { ul.hidden = ul.dataset.outlineFor !== activeId; });
  $('[data-outline-empty]')!.hidden = !!doc?.headings.length && kind === 'markdown';
  updateSymbols();
}

// ─── Headings: where am I, breadcrumbs, outline ─────────────────────────────

/** Index of the heading at the top of the active view. */
function currentHeadingIndex(id: string): number {
  const pane = paneOf(id);
  const doc = wsFile(id);
  if (!pane || !doc?.headings.length) return -1;
  let found = -1;
  if (modeOf(id) === 'source') {
    const scroller = $('.source-scroll', pane)!;
    const lines = $$('.line', scroller);
    const top = scroller.getBoundingClientRect().top + 4;
    doc.headings.forEach((h, i) => {
      const el = lines[h.line - 1];
      if (el && el.getBoundingClientRect().top <= top) found = i;
    });
  } else {
    const scroller = $('.preview-view', pane)!;
    // A heading revealed near the end can't scroll to the top; it stays "current"
    // until the reader scrolls by hand.
    if (revealed?.id === id) {
      const i = doc.headings.findIndex(h => h.slug === revealed!.slug);
      if (i >= 0) return i;
    }
    const top = scroller.getBoundingClientRect().top + 24;
    doc.headings.forEach((h, i) => {
      const el = headingEl(pane, h.slug);
      if (el && el.getBoundingClientRect().top <= top) found = i;
    });
  }
  return found;
}

let revealed: { id: string; slug: string } | null = null;
const forgetRevealed = () => { if (revealed) { revealed = null; scheduleSymbols(); } };

const headingEl = (pane: HTMLElement, slug: string) =>
  pane.querySelector<HTMLElement>(`.markdown-body [id="${CSS.escape(slug)}"]`);

/** A heading and its ancestors (h1 › h2 › h3). */
function headingPath(headings: WsHeading[], index: number): WsHeading[] {
  if (index < 0) return [];
  const path = [headings[index]];
  for (let i = index - 1; i >= 0; i--) {
    if (headings[i].depth < path[0].depth) path.unshift(headings[i]);
  }
  return path;
}

export function currentHeading(): WsHeading | null {
  if (!activeId) return null;
  const doc = wsFile(activeId);
  const i = currentHeadingIndex(activeId);
  return i >= 0 && doc ? doc.headings[i] : null;
}

let symbolsFrame = 0;
function scheduleSymbols() {
  if (symbolsFrame) return;
  symbolsFrame = requestAnimationFrame(() => { symbolsFrame = 0; updateSymbols(); });
}

function updateSymbols() {
  if (!activeId || kindOf(activeId) !== 'markdown') return;
  const pane = paneOf(activeId)!;
  const doc = wsFile(activeId)!;
  const index = currentHeadingIndex(activeId);
  const path = headingPath(doc.headings, index);
  const key = path.map(h => h.slug).join('/');
  const holder = $('.crumb-symbols', pane)!;
  if (holder.dataset.key !== key) {
    holder.dataset.key = key;
    const sep = `<span class="crumb-sep">${codicon('chevron-right')}</span>`;
    holder.innerHTML = path
      .map(h => `${sep}<span class="crumb" data-crumb-heading="${escapeHtml(h.slug)}" title="${escapeHtml(h.text)}">${codicon('symbol-string')}<span>${escapeHtml(h.text)}</span></span>`)
      .join('');
  }
  const current = doc.headings[index]?.slug;
  $$(`[data-outline-for="${activeId}"] .outline-row`).forEach(r => r.classList.toggle('is-selected', r.dataset.heading === current));
}

// ─── Revealing headings and lines ───────────────────────────────────────────

/** The browser's own #hash jump (and scrollIntoView) would also scroll the
 *  overflow:hidden shell containers; reset them and scroll only the view. */
function resetShells() {
  $$('.workbench-body, .main-area, .editor-group, .editor-panes, .editor-pane, .editor-views').forEach(el => {
    el.scrollTop = 0;
    el.scrollLeft = 0;
  });
}

const behavior = (smooth: boolean): ScrollBehavior => (smooth && !prefersReducedMotion() ? 'smooth' : 'auto');

function flashEl(el: HTMLElement, cls: string, ms: number) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}

export function revealHeading(id: string, slug: string, { smooth = true, flash = false } = {}) {
  const pane = paneOf(id);
  if (!pane) return;
  const mode = modeOf(id);
  const h = wsFile(id)?.headings.find(x => x.slug === slug);
  if (mode !== 'preview' && h) revealLine(id, h.line, { smooth, flash: flash && mode === 'source', select: false, top: true });
  if (mode === 'source') return;
  const el = headingEl(pane, slug);
  const scroller = $('.preview-view', pane);
  if (!el || !scroller) return;
  resetShells();
  const offset = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
  const top = scroller.scrollTop + el.getBoundingClientRect().top - scroller.getBoundingClientRect().top - offset;
  scroller.scrollTo({ top, behavior: behavior(smooth) });
  revealed = { id, slug };
  scheduleSymbols();
  if (flash) flashEl(el, 'is-target', 1700);
}

interface RevealLineOptions {
  smooth?: boolean;
  flash?: boolean;
  /** Also make it the current line (cursor). */
  select?: boolean;
  /** Put the line at the top instead of a third of the way down. */
  top?: boolean;
}

export function revealLine(id: string, line: number, { smooth = true, flash = false, select = true, top = false }: RevealLineOptions = {}) {
  const pane = paneOf(id);
  const scroller = pane && $('.source-scroll', pane);
  if (!pane || !scroller) return;
  const lines = $$('.line', scroller);
  const el = lines[Math.min(Math.max(line, 1), lines.length) - 1];
  if (!el) return;
  resetShells();
  const delta = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
  const y = scroller.scrollTop + delta - (top ? 0 : scroller.clientHeight / 3);
  scroller.scrollTo({ top: Math.max(0, y), behavior: behavior(smooth) });
  if (select) setCurrentLine(pane, lines.indexOf(el) + 1, 1);
  if (flash) flashEl(el, 'is-flash', 1500);
}

function setCurrentLine(pane: HTMLElement, line: number, col: number) {
  $$('.source-scroll .line.is-current', pane).forEach(l => l.classList.remove('is-current'));
  $$('.source-scroll .line', pane)[line - 1]?.classList.add('is-current');
  pane.dataset.line = String(line);
  pane.dataset.col = String(col);
  if (pane.dataset.paneId === activeId) $('#status-cursor')!.textContent = `Ln ${line}, Col ${col}`;
}

// ─── View modes ─────────────────────────────────────────────────────────────

export function setMode(mode: ViewMode, id: string | null = activeId) {
  const pane = paneOf(id);
  if (!pane || !id || kindOf(id) !== 'markdown') return;
  const from = modeOf(id);
  if (from === mode) return;
  // Keep your place: the heading at the top of one view goes to the top of the other.
  const doc = wsFile(id);
  const at = doc?.headings[currentHeadingIndex(id)];
  pane.dataset.mode = mode;
  revealed = null;
  updateChrome();
  if (mode !== 'preview') minimapFor($('.source-view', pane)!)?.redraw();
  if (at) revealHeading(id, at.slug, { smooth: false });
  else scrollersOf(id).forEach(s => { s.scrollTop = 0; });
  updateSymbols();
  log(`${editorName(id)}: ${mode === 'split' ? 'preview to the side' : mode}`);
}

export function toggleMode() {
  const mode = modeOf();
  setMode(mode === 'preview' ? 'source' : 'preview');
}

// ─── Links ──────────────────────────────────────────────────────────────────

export function copyLink(id: string | null = activeId, hash = '') {
  if (!id || id === NOT_FOUND_ID) return;
  void shareOrCopy(absoluteUrl(fileHref(id) + hash), titleFor(id));
}
export function copyRelativePath(id: string | null = activeId) {
  if (id && id !== WELCOME_ID && id !== NOT_FOUND_ID) void copyText(editorName(id), 'Relative path copied');
}
export const openInBrowserTab = (id: string) => window.open(fileHref(id), '_blank', 'noopener');

/** In-app navigation for workspace links; returns false to let the browser handle it. */
export function handleLink(a: HTMLAnchorElement, e: MouseEvent): boolean {
  if (e.defaultPrevented || !isPlainClick(e)) return false;
  if (a.classList.contains('heading-anchor')) {
    e.preventDefault();
    const pane = a.closest<HTMLElement>('.editor-pane');
    const id = pane?.dataset.paneId;
    const slug = a.closest('[id]')?.id;
    if (!id || !slug) return true;
    window.history.replaceState({ id }, '', `${fileHref(id)}#${slug}`);
    revealHeading(id, slug, { flash: true });
    copyLink(id, `#${slug}`);
    return true;
  }
  if (a.target === '_blank' || a.hasAttribute('download')) return false;
  const raw = a.getAttribute('href') ?? '';
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin) return false;
  const id = raw.startsWith('#') ? activeId : (a.dataset.fileId ?? fileIdFromPath(url.pathname));
  if (!id || !paneOf(id)) return false;
  e.preventDefault();
  openEditor(id, { preview: a.dataset.open === 'preview', hash: url.hash });
  closeDrawerOnMobile();
  return true;
}

// ─── Search results ─────────────────────────────────────────────────────────

/** Open a search match: the line in the source view, or the text in the preview. */
export function revealMatch(id: string, line: number, pattern: RegExp) {
  openEditor(id, { preview: true });
  const mode = modeOf(id);
  if (mode !== 'preview') revealLine(id, line, { flash: true });
  if (mode === 'source') return;
  const pane = paneOf(id)!;
  const doc = wsFile(id)!;
  const section = [...doc.headings].reverse().find(h => h.line <= line);
  if (section?.line === line) return revealHeading(id, section.slug, { flash: true });

  // Find the first match after the section heading in the rendered preview.
  const body = $('.markdown-body', pane)!;
  const start = section ? headingEl(pane, section.slug) : null;
  const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  if (start) walker.currentNode = start;
  const re = new RegExp(pattern.source, pattern.flags.replace('g', ''));
  let node: Node | null;
  while ((node = walker.nextNode())) {
    const m = re.exec(node.textContent ?? '');
    if (!m || !m[0]) continue;
    const range = document.createRange();
    range.setStart(node, m.index);
    range.setEnd(node, m.index + m[0].length);
    const scroller = $('.preview-view', pane)!;
    resetShells();
    const r = range.getBoundingClientRect();
    const s = scroller.getBoundingClientRect();
    scroller.scrollTo({ top: scroller.scrollTop + r.top - s.top - scroller.clientHeight / 3, behavior: behavior(true) });
    const highlights = (CSS as any).highlights;
    if (highlights && typeof (window as any).Highlight === 'function') {
      highlights.set('search-match', new (window as any).Highlight(range));
      setTimeout(() => highlights.delete('search-match'), 2500);
    }
    return;
  }
  if (section) revealHeading(id, section.slug, { flash: true });
}

// ─── Setup ──────────────────────────────────────────────────────────────────

function injectHeadingAnchors() {
  $$('.editor-pane[data-kind="markdown"]').forEach(pane => {
    const id = pane.dataset.paneId!;
    $$('.markdown-body :is(h1, h2, h3)[id]', pane).forEach(h => {
      const a = document.createElement('a');
      a.className = 'heading-anchor';
      a.href = `${fileHref(id)}#${h.id}`;
      a.title = 'Copy link to this section';
      a.setAttribute('aria-label', `Copy link to “${h.textContent?.trim()}”`);
      a.innerHTML = codicon('link', 14);
      h.prepend(a);
    });
  });
}

function caretColumn(lineEl: HTMLElement, x: number, y: number): number {
  const doc = document as any;
  let node: Node | null = null;
  let offset = 0;
  if (doc.caretPositionFromPoint) {
    const p = doc.caretPositionFromPoint(x, y);
    node = p?.offsetNode ?? null;
    offset = p?.offset ?? 0;
  } else if (doc.caretRangeFromPoint) {
    const r = doc.caretRangeFromPoint(x, y);
    node = r?.startContainer ?? null;
    offset = r?.startOffset ?? 0;
  }
  if (!node || !lineEl.contains(node)) return 1;
  const range = document.createRange();
  range.setStart(lineEl, 0);
  range.setEnd(node, offset);
  return range.toString().length + 1;
}

function wireEvents() {
  const strip = $('#tabs')!;
  strip.addEventListener('click', (e) => {
    const tab = (e.target as Element).closest<HTMLElement>('.tab');
    if (!tab) return;
    const id = tab.dataset.tabId!;
    if ((e.target as Element).closest('.tab-close')) closeEditor(id);
    else if (id !== activeId) activate(id, '', 'push');
  });
  strip.addEventListener('auxclick', (e) => {
    const tab = (e.target as Element).closest<HTMLElement>('.tab');
    if (tab && e.button === 1) { e.preventDefault(); closeEditor(tab.dataset.tabId!); }
  });
  strip.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
  strip.addEventListener('dblclick', (e) => {
    const tab = (e.target as Element).closest<HTMLElement>('.tab');
    if (tab && !(e.target as Element).closest('.tab-close')) pin(tab.dataset.tabId!);
  });
  strip.addEventListener('keydown', (e) => {
    const tab = (e.target as Element).closest<HTMLElement>('.tab');
    if (!tab) return;
    const ids = openTabIds();
    const i = ids.indexOf(tab.dataset.tabId!);
    let next: string | undefined;
    if (e.key === 'ArrowRight') next = ids[(i + 1) % ids.length];
    else if (e.key === 'ArrowLeft') next = ids[(i - 1 + ids.length) % ids.length];
    else if (e.key === 'Home') next = ids[0];
    else if (e.key === 'End') next = ids[ids.length - 1];
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); closeEditor(ids[i]); $<HTMLElement>('.tab.is-active')?.focus(); return; }
    if (!next) return;
    e.preventDefault();
    activate(next, '', 'push');
    $<HTMLElement>('.tab.is-active')?.focus();
  });
  // A vertical wheel scrolls the tab strip sideways.
  strip.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { strip.scrollLeft += e.deltaY; e.preventDefault(); }
  }, { passive: false });

  $('#editor-actions')!.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLElement>('[data-editor-action]');
    if (!btn) return;
    switch (btn.dataset.editorAction) {
      case 'show-source': return setMode('source');
      case 'show-preview': return setMode('preview');
      case 'split': return setMode(modeOf() === 'split' ? 'preview' : 'split');
      case 'download': return download(RESUME_PDF);
      case 'copy-link': return copyLink();
    }
  });

  // Breadcrumbs: headings jump, the file opens symbol search, the root reveals the explorer.
  $('#editor-panes')!.addEventListener('click', (e) => {
    const crumb = (e.target as Element).closest<HTMLElement>('.crumb');
    if (!crumb || !activeId) return;
    if (crumb.dataset.crumbHeading) revealHeading(activeId, crumb.dataset.crumbHeading, { flash: true });
    else crumb.dispatchEvent(new CustomEvent('crumb', { bubbles: true, detail: crumb.dataset.crumb }));
  });

  // Track the heading under the top of each view.
  $$('.editor-pane[data-kind="markdown"]').forEach(pane => {
    $$('.preview-view, .source-scroll', pane).forEach(s => {
      s.addEventListener('scroll', () => {
        if (pane.dataset.paneId === activeId) scheduleSymbols();
      }, { passive: true });
      // Scrolling by hand ends a "revealed heading".
      ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(t => s.addEventListener(t, forgetRevealed, { passive: true }));
    });

    // Source view: click places the cursor; ↑/↓ move it.
    const source = $('.source-scroll', pane)!;
    source.addEventListener('click', (e) => {
      const line = (e.target as Element).closest<HTMLElement>('.line');
      if (!line) return;
      const lines = $$('.line', source);
      const n = lines.indexOf(line) + 1;
      setCurrentLine(pane, n, caretColumn(line, e.clientX, e.clientY));
      // In split view the preview follows the cursor's section.
      if (modeOf(pane.dataset.paneId!) === 'split') {
        const section = [...wsFile(pane.dataset.paneId!)!.headings].reverse().find(h => h.line <= n);
        if (section) revealHeading(pane.dataset.paneId!, section.slug, { smooth: true });
      }
    });
    source.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      const n = Number(pane.dataset.line ?? 1) + (e.key === 'ArrowDown' ? 1 : -1);
      const total = $$('.line', source).length;
      const line = Math.min(Math.max(n, 1), total);
      setCurrentLine(pane, line, 1);
      const el = $$('.line', source)[line - 1];
      const r = el.getBoundingClientRect();
      const s = source.getBoundingClientRect();
      if (r.top < s.top) source.scrollTop -= s.top - r.top;
      else if (r.bottom > s.bottom) source.scrollTop += r.bottom - s.bottom;
    });
  });

  // Outline: click to reveal (and make it the URL's #hash, so it can be shared).
  $$('.outline-row[data-heading]').forEach(row => row.addEventListener('click', (e) => {
    if (!isPlainClick(e)) return;
    e.preventDefault();
    const id = row.closest<HTMLElement>('[data-outline-for]')!.dataset.outlineFor!;
    if (id !== activeId) return;
    window.history.replaceState({ id }, '', `${fileHref(id)}#${row.dataset.heading}`);
    revealHeading(id, row.dataset.heading!, { flash: true });
    closeDrawerOnMobile();
  }));

  window.addEventListener('popstate', () => {
    const id = fileIdFromPath(location.pathname) ?? (paneOf(NOT_FOUND_ID) ? NOT_FOUND_ID : WELCOME_ID);
    openEditor(id, { hash: location.hash, history: 'none' });
  });
}

export function initEditor() {
  const initial = document.getElementById('workbench')!.dataset.initialFile || WELCOME_ID;
  tabs.push({ id: initial, preview: false });
  activeId = initial;
  mru.push(initial);
  injectHeadingAnchors();
  wireEvents();
  window.history.replaceState({ id: initial }, '');

  if (initial === WELCOME_ID && store.get('welcomeOnStartup') === 'false') {
    closeEditor(initial);
    return;
  }
  renderTabs();
  updateChrome();
  if (location.hash.length > 1 && kindOf(initial) === 'markdown') {
    const slug = decodeURIComponent(location.hash.slice(1));
    requestAnimationFrame(() => revealHeading(initial, slug, { smooth: false, flash: true }));
  }
}
