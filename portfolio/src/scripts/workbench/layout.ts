// Workbench layout: side bar views, panes, sashes, panel, mobile drawer.
import { codicon } from '../../icons/icon';
import { isMobile, store } from './data';

const wb = () => document.getElementById('workbench')!;
const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];

const listeners: Record<string, Array<(arg?: string) => void>> = {};
export function onLayout(event: 'view' | 'panel' | 'panelTab', fn: (arg?: string) => void) {
  (listeners[event] ||= []).push(fn);
}
const emit = (event: string, arg?: string) => listeners[event]?.forEach(fn => fn(arg));

// ─── Side bar ───────────────────────────────────────────────────────────────

export const sidebarVisible = () => (isMobile() ? wb().classList.contains('drawer-open') : !wb().classList.contains('sidebar-hidden'));
export const activeView = () => $('.activity-item.is-active')?.dataset.view ?? 'explorer';

export function setSidebar(show: boolean) {
  if (isMobile()) return setDrawer(show);
  wb().classList.toggle('sidebar-hidden', !show);
  const btn = $('.layout-toggle-sidebar');
  if (btn) {
    btn.setAttribute('aria-pressed', String(show));
    btn.classList.toggle('is-active', show);
    btn.innerHTML = codicon(show ? 'layout-sidebar-left' : 'layout-sidebar-left-off');
  }
  store.set('sidebar', show ? 'visible' : 'hidden');
}

export const toggleSidebar = () => setSidebar(!sidebarVisible());

/** Show a side bar view. Clicking the active view's icon again hides the side bar (desktop). */
export function showView(view: string, { toggle = false, focus = true } = {}) {
  if (toggle && view === activeView() && sidebarVisible() && !isMobile()) return setSidebar(false);
  $$('.activity-item[data-view]').forEach(b => {
    const on = b.dataset.view === view;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', String(on));
  });
  $$('.sidebar-view').forEach(v => { v.hidden = v.dataset.view !== view; });
  setSidebar(true);
  if (focus) {
    const input = view === 'search' ? $<HTMLInputElement>('#search-input') : view === 'extensions' ? $<HTMLInputElement>('#extensions-filter') : null;
    if (input) requestAnimationFrame(() => { input.focus(); input.select(); });
  }
  emit('view', view);
}

// ─── Mobile drawer ──────────────────────────────────────────────────────────

export function setDrawer(open: boolean) {
  wb().classList.toggle('drawer-open', open);
  $('#drawer-toggle')?.setAttribute('aria-expanded', String(open));
}
export const closeDrawerOnMobile = () => { if (isMobile()) setDrawer(false); };

// ─── Panes (collapsible sections in a view) ─────────────────────────────────

export function setPaneExpanded(pane: HTMLElement, expanded: boolean) {
  pane.classList.toggle('is-expanded', expanded);
  pane.querySelector('.pane-header')?.setAttribute('aria-expanded', String(expanded));
}
export const togglePane = (name: string) => {
  const pane = $(`.pane[data-pane="${name}"]`);
  if (pane) setPaneExpanded(pane, !pane.classList.contains('is-expanded'));
};

// ─── Panel ──────────────────────────────────────────────────────────────────

export const panelVisible = () => !$('#panel')!.hidden;
export const activePanelTab = () => $('.panel-tab.is-active')?.dataset.panelTab ?? 'terminal';

export function setPanel(show: boolean) {
  const panel = $('#panel')!;
  panel.hidden = !show;
  $('#sash-panel')!.hidden = !show;
  if (!show) setMaximized(false);
  const btn = $('.layout-toggle-panel');
  if (btn) {
    btn.setAttribute('aria-pressed', String(show));
    btn.classList.toggle('is-active', show);
    btn.innerHTML = codicon(show ? 'layout-panel' : 'layout-panel-off');
  }
  emit('panel', show ? 'show' : 'hide');
}

export function showPanelTab(tab: string) {
  $$('.panel-tab').forEach(t => {
    const on = t.dataset.panelTab === tab;
    t.classList.toggle('is-active', on);
    t.setAttribute('aria-selected', String(on));
  });
  $$('.panel-view').forEach(v => v.classList.toggle('is-active', v.dataset.panelView === tab));
  $$('[data-when-panel]').forEach(el => { el.hidden = el.dataset.whenPanel !== tab; });
  if (!panelVisible()) setPanel(true);
  emit('panelTab', tab);
}

export function setMaximized(max: boolean) {
  wb().classList.toggle('panel-maximized', max);
  const btn = $('[data-command="panel.maximize"]');
  if (btn) {
    btn.innerHTML = codicon(max ? 'chevron-down' : 'chevron-up');
    btn.title = max ? 'Restore Panel Size' : 'Maximize Panel Size';
  }
}
export const toggleMaximized = () => {
  if (!panelVisible()) setPanel(true);
  setMaximized(!wb().classList.contains('panel-maximized'));
};

// ─── Sashes ─────────────────────────────────────────────────────────────────

function drag(sash: HTMLElement, onMove: (e: PointerEvent) => void, onEnd?: () => void) {
  sash.addEventListener('pointerdown', (down) => {
    if (down.button !== 0) return;
    down.preventDefault();
    sash.setPointerCapture(down.pointerId);
    sash.classList.add('is-dragging');
    document.body.style.cursor = getComputedStyle(sash).cursor;
    document.body.style.userSelect = 'none';
    const move = (e: PointerEvent) => onMove(e);
    const up = () => {
      sash.classList.remove('is-dragging');
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      sash.removeEventListener('pointermove', move);
      sash.removeEventListener('pointerup', up);
      sash.removeEventListener('pointercancel', up);
      onEnd?.();
    };
    sash.addEventListener('pointermove', move);
    sash.addEventListener('pointerup', up);
    sash.addEventListener('pointercancel', up);
  });
}

export function initLayout() {
  // Restore sizes / visibility.
  const w = Number(store.get('sidebarWidth'));
  if (w) wb().style.setProperty('--sidebar-w', `${w}px`);
  const h = Number(store.get('panelHeight'));
  if (h) wb().style.setProperty('--panel-h', `${h}px`);
  if (store.get('sidebar') === 'hidden' && !isMobile()) setSidebar(false);

  // Side bar sash: drag to resize, drag far enough left to hide (like VS Code).
  const sidebarSash = $('#sash-sidebar')!;
  drag(sidebarSash, (e) => {
    const left = $('.sidebar')!.getBoundingClientRect().left;
    const width = e.clientX - left;
    if (width < 120) { setSidebar(false); return; }
    if (!sidebarVisible()) setSidebar(true);
    const clamped = Math.round(Math.min(Math.max(width, 170), Math.min(640, innerWidth - 320)));
    wb().style.setProperty('--sidebar-w', `${clamped}px`);
    store.set('sidebarWidth', String(clamped));
  });
  sidebarSash.addEventListener('dblclick', () => {
    wb().style.removeProperty('--sidebar-w');
    store.set('sidebarWidth', '');
  });

  // Panel sash.
  const panelSash = $('#sash-panel')!;
  drag(panelSash, (e) => {
    const main = $('.main-area')!.getBoundingClientRect();
    const height = main.bottom - e.clientY;
    if (height < 60) { setPanel(false); return; }
    const clamped = Math.round(Math.min(Math.max(height, 100), main.height - 80));
    wb().style.setProperty('--panel-h', `${clamped}px`);
    store.set('panelHeight', String(clamped));
  });
  panelSash.addEventListener('dblclick', () => {
    wb().style.removeProperty('--panel-h');
    store.set('panelHeight', '');
  });

  // Pane headers collapse / expand (not when clicking their action buttons).
  document.addEventListener('click', (e) => {
    const header = (e.target as Element).closest<HTMLElement>('.pane-header');
    if (!header || (e.target as Element).closest('.pane-actions button')) return;
    const pane = header.closest<HTMLElement>('.pane');
    if (pane) setPaneExpanded(pane, !pane.classList.contains('is-expanded'));
  });
  document.addEventListener('keydown', (e) => {
    const header = (e.target as Element).closest?.<HTMLElement>('.pane-header');
    if (!header || e.target !== header || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    header.click();
  });

  // Mobile drawer.
  $('#drawer-toggle')?.addEventListener('click', () => setDrawer(!wb().classList.contains('drawer-open')));
  $('#drawer-backdrop')?.addEventListener('click', () => setDrawer(false));
  window.matchMedia('(max-width: 700px)').addEventListener('change', (m) => {
    if (!m.matches) setDrawer(false);
  });
}
