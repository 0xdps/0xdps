import { portfolioFiles, fileHref, fileIdFromPath, pageTitle } from '../data/portfolioFiles';
import { fileIconSvg, tabInnerHtml, type TabView } from './fileIcons';

/** Pseudo-file shown on the 404 page; it has no URL of its own. */
const NOT_FOUND_ID = 'not-found';

type HistoryMode = 'push' | 'replace' | 'none';

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The element that actually scrolls inside an editor pane. */
const scrollerOf = (pane: HTMLElement) => pane.querySelector<HTMLElement>('.editor-body') ?? pane;

/** True for plain left-clicks; modified clicks (new tab, etc.) are left to the browser. */
const isPlainClick = (e: MouseEvent) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

class VSCodeState {
  private tabs: TabView[] = [];
  private quickOpenVisible = false;
  private activeFileId: string | null = null;
  private mobileSidebarOpen = false;

  init() {
    this.setupFileLinks();
    this.setupKeyboardShortcuts();
    this.setupFolderToggle();
    this.setupQuickOpen();
    this.setupMobileSidebar();
    this.setupSharing();
    this.setupHistory();
    this.restoreInitialFile();
  }

  // ─── Initial state (server-rendered) ─────────────────────────────────────
  /** Adopt the file the server rendered as open, so the client state matches the page. */
  private restoreInitialFile() {
    const initialId = document.getElementById('vscode-app')?.dataset.initialFile || '';
    if (!initialId) {
      this.showWelcomeScreen();
      history.replaceState({ fileId: null }, '');
      return;
    }

    this.tabs = [{ id: initialId, name: this.fileName(initialId), active: true, unsaved: false }];
    this.activeFileId = initialId;
    this.renderTabs();
    this.setupScrollTracking();
    if (initialId !== NOT_FOUND_ID) history.replaceState({ fileId: initialId }, '');
    if (location.hash) {
      // Let layout settle before jumping to a deep link like /experience#zynga.
      requestAnimationFrame(() => this.scrollToAnchor(location.hash, false));
    }
  }

  private fileName(id: string) {
    if (id === NOT_FOUND_ID) return NOT_FOUND_ID;
    return portfolioFiles.find(f => f.id === id)?.name || id;
  }

  // ─── Links: explorer, welcome screen, 404 list, quick open ───────────────
  /**
   * Every file entry is a real <a href="/section">, so it can be opened in a new tab,
   * copied, or crawled. Plain clicks are intercepted and open the file in place.
   */
  private setupFileLinks() {
    document.addEventListener('click', (e) => {
      const link = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-file-id]');
      if (!link || !isPlainClick(e)) return;
      const fileId = link.dataset.fileId;
      if (!fileId) return;
      e.preventDefault();
      this.openFile(fileId);
      if (link.classList.contains('qo-item')) this.hideQuickOpen();
    });
  }

  // ─── History / URL sync ──────────────────────────────────────────────────
  private setupHistory() {
    window.addEventListener('popstate', () => {
      const fileId = fileIdFromPath(location.pathname);
      if (fileId) {
        this.openFile(fileId, { history: 'none' });
        if (location.hash) this.scrollToAnchor(location.hash, true);
      } else if (location.pathname === '/' || location.pathname === '') {
        this.showWelcomeWithTabs();
      } else if (this.tabs.some(t => t.id === NOT_FOUND_ID)) {
        this.activateTab(NOT_FOUND_ID, 'none');
      }
    });
  }

  /** Reflect the active file in the address bar and document title. */
  private syncUrl(mode: HistoryMode) {
    const id = this.activeFileId;
    const file = id ? portfolioFiles.find(f => f.id === id) : null;
    document.title = id === NOT_FOUND_ID ? document.title : pageTitle(file);
    if (mode === 'none' || id === NOT_FOUND_ID) return;

    const path = id ? fileHref(id) : '/';
    if (location.pathname === path && !location.hash) {
      history.replaceState({ fileId: id }, '');
      return;
    }
    if (mode === 'push') history.pushState({ fileId: id }, '', path);
    else history.replaceState({ fileId: id }, '', path);
  }

  // ─── Sharing: copy-link button + deep-link anchors ───────────────────────
  private setupSharing() {
    document.addEventListener('click', async (e) => {
      const target = e.target as HTMLElement;

      const copyBtn = target.closest<HTMLButtonElement>('.copy-link-btn');
      if (copyBtn) {
        const href = copyBtn.dataset.copyHref || location.pathname;
        const url = new URL(href, location.origin).href;
        const file = portfolioFiles.find(f => fileHref(f.id) === href);
        const shared = await this.shareOrCopy(url, file ? pageTitle(file) : document.title);
        if (shared === 'copied') this.flash(copyBtn, 'Copied!');
        return;
      }

      const anchor = target.closest<HTMLAnchorElement>('a.anchor-link');
      if (anchor && isPlainClick(e)) {
        e.preventDefault();
        const url = new URL(anchor.getAttribute('href') || '', location.origin);
        history.replaceState({ fileId: this.activeFileId }, '', url.pathname + url.hash);
        this.scrollToAnchor(url.hash, true);
        const shared = await this.shareOrCopy(url.href, document.title);
        if (shared === 'copied') this.flash(anchor);
      }
    });
  }

  /** On touch devices use the native share sheet; elsewhere copy to the clipboard. */
  private async shareOrCopy(url: string, title: string): Promise<'shared' | 'copied' | 'failed'> {
    const touch = window.matchMedia('(hover: none)').matches;
    if (touch && navigator.share) {
      try {
        await navigator.share({ title, url });
        return 'shared';
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return 'failed';
        // Fall through to clipboard if sharing isn't possible.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      return 'copied';
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok ? 'copied' : 'failed';
    }
  }

  private flash(el: HTMLElement, label?: string) {
    const labelEl = el.querySelector<HTMLElement>('.crumb-action-label');
    const original = labelEl?.textContent;
    el.classList.add('copied');
    if (labelEl && label) labelEl.textContent = label;
    clearTimeout((el as any)._flashTimer);
    (el as any)._flashTimer = setTimeout(() => {
      el.classList.remove('copied');
      if (labelEl && original != null) labelEl.textContent = original;
    }, 1600);
  }

  /** Scroll the active pane to `#id` and briefly highlight it. */
  private scrollToAnchor(hash: string, smooth: boolean) {
    const pane = document.querySelector<HTMLElement>(`.editor-pane[data-pane-id="${this.activeFileId}"]`);
    if (!pane || !hash) return;
    let el: HTMLElement | null = null;
    try {
      el = pane.querySelector<HTMLElement>(decodeURIComponent(hash));
    } catch {
      return; // not a valid selector
    }
    if (!el) return;
    // Scroll only the pane. scrollIntoView (and the browser's own #hash jump) would also
    // scroll the overflow:hidden shell containers and shift the whole editor layout.
    document.querySelectorAll<HTMLElement>('#vscode-app, .vscode-body, .vscode-workspace, .vscode-editor-area, #editor')
      .forEach(c => { c.scrollTop = 0; c.scrollLeft = 0; });
    const scroller = scrollerOf(pane);
    const offset = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    const top = scroller.scrollTop + el.getBoundingClientRect().top - scroller.getBoundingClientRect().top - offset;
    scroller.scrollTo({ top, behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto' });
    el.classList.remove('anchor-target');
    void el.offsetWidth; // restart the highlight animation
    el.classList.add('anchor-target');
  }

  // ─── Mobile Sidebar ────────────────────────────────────────────────────────
  private setupMobileSidebar() {
    const explorerBtn = document.querySelector<HTMLElement>('.activity-item[data-view="explorer"]');
    const sidebar = document.querySelector<HTMLElement>('.sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (!explorerBtn || !sidebar || !backdrop) return;

    const isMobile = () => window.innerWidth <= 560;

    const openSidebar = () => {
      sidebar.classList.add('mobile-open');
      backdrop.classList.add('visible');
      backdrop.style.display = 'block';
      explorerBtn.setAttribute('aria-expanded', 'true');
      this.mobileSidebarOpen = true;
    };

    explorerBtn.addEventListener('click', () => {
      if (!isMobile()) return;
      this.mobileSidebarOpen ? this.closeMobileSidebar() : openSidebar();
    });

    backdrop.addEventListener('click', () => this.closeMobileSidebar());

    // Close when screen grows past mobile breakpoint
    window.addEventListener('resize', () => {
      if (!isMobile() && this.mobileSidebarOpen) this.closeMobileSidebar();
    });
  }

  private closeMobileSidebar() {
    if (!this.mobileSidebarOpen) return;
    const sidebar = document.querySelector<HTMLElement>('.sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const explorerBtn = document.querySelector<HTMLElement>('.activity-item[data-view="explorer"]');
    sidebar?.classList.remove('mobile-open');
    if (backdrop) { backdrop.classList.remove('visible'); backdrop.style.display = 'none'; }
    explorerBtn?.setAttribute('aria-expanded', 'false');
    this.mobileSidebarOpen = false;
  }

  private setupFolderToggle() {
    const folderHeader = document.querySelector<HTMLElement>('.folder-header');
    if (!folderHeader) return;
    const toggle = () => {
      document.querySelectorAll<HTMLElement>('.sidebar-content .file-item').forEach(item => {
        item.classList.toggle('hidden');
      });
      folderHeader.classList.toggle('collapsed');
    };
    folderHeader.addEventListener('click', toggle);
    folderHeader.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      }
    });
  }

  private setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'w') {
        e.preventDefault();
        if (this.activeFileId) this.closeTab(this.activeFileId);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'p') {
        e.preventDefault();
        this.toggleQuickOpen();
      }
      if (e.key === 'Escape' && this.quickOpenVisible) {
        this.hideQuickOpen();
      }
    });
  }

  // ─── Cmd+P Quick Open ─────────────────────────────────────────────────────
  private setupQuickOpen() {
    const overlay = document.getElementById('quick-open-overlay');
    const input = document.getElementById('quick-open-input') as HTMLInputElement | null;
    const results = document.getElementById('quick-open-results');
    if (!overlay || !input || !results) return;

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) this.hideQuickOpen();
    });

    input.addEventListener('input', () => this.renderQuickOpenResults(input.value));

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { this.hideQuickOpen(); return; }
      const items = results.querySelectorAll<HTMLElement>('.qo-item');
      const focused = results.querySelector<HTMLElement>('.qo-item.focused');
      if (e.key === 'Enter') {
        const fileId = focused?.getAttribute('data-file-id');
        if (fileId) { this.openFile(fileId); this.hideQuickOpen(); }
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!items.length) return;
        let idx = focused ? Array.from(items).indexOf(focused) : -1;
        idx = e.key === 'ArrowDown' ? (idx + 1) % items.length : (idx - 1 + items.length) % items.length;
        focused?.classList.remove('focused');
        items[idx].classList.add('focused');
        items[idx].scrollIntoView({ block: 'nearest' });
      }
    });

    results.addEventListener('mouseover', (e) => {
      const item = (e.target as HTMLElement).closest<HTMLElement>('.qo-item');
      if (!item || item.classList.contains('focused')) return;
      results.querySelector('.qo-item.focused')?.classList.remove('focused');
      item.classList.add('focused');
    });
  }

  private toggleQuickOpen() {
    this.quickOpenVisible ? this.hideQuickOpen() : this.showQuickOpen();
  }

  private showQuickOpen() {
    const overlay = document.getElementById('quick-open-overlay');
    const input = document.getElementById('quick-open-input') as HTMLInputElement | null;
    if (!overlay || !input) return;
    overlay.classList.add('visible');
    this.quickOpenVisible = true;
    input.value = '';
    this.renderQuickOpenResults('');
    requestAnimationFrame(() => input.focus());
  }

  private hideQuickOpen() {
    document.getElementById('quick-open-overlay')?.classList.remove('visible');
    this.quickOpenVisible = false;
  }

  private renderQuickOpenResults(query: string) {
    const results = document.getElementById('quick-open-results');
    if (!results) return;
    const q = query.toLowerCase();
    const filtered = q
      ? portfolioFiles.filter(f => f.name.toLowerCase().includes(q) || (f.description || '').toLowerCase().includes(q))
      : portfolioFiles;

    results.innerHTML = filtered.map((f, i) => `
      <a class="qo-item${i === 0 ? ' focused' : ''}" href="${fileHref(f.id)}" data-file-id="${f.id}">
        <span class="qo-icon">${fileIconSvg(f.icon === 'pdf', 14)}</span>
        <span class="qo-name">${f.name}</span>
        <span class="qo-desc">${f.description || ''}</span>
      </a>
    `).join('');
  }

  // ─── Open / Close ─────────────────────────────────────────────────────────
  openFile(fileId: string, { history: mode = 'push' as HistoryMode } = {}) {
    this.closeMobileSidebar();

    this.tabs.forEach(t => t.active = false);
    const existingTab = this.tabs.find(t => t.id === fileId);

    if (existingTab) {
      existingTab.active = true;
    } else {
      this.tabs.push({ id: fileId, name: this.fileName(fileId), active: true, unsaved: true });
      // Simulate auto-save after 2 s
      setTimeout(() => {
        const tab = this.tabs.find(t => t.id === fileId);
        if (tab) { tab.unsaved = false; this.renderTabs(); }
      }, 2000);
    }

    this.activeFileId = fileId;
    this.showEditor();
    this.renderTabs();
    this.updateActivePane();
    this.updateSidebarActive();
    this.updateTitleBar();
    this.setupScrollTracking();
    this.syncUrl(mode);
  }

  closeTab(fileId: string) {
    const tabIndex = this.tabs.findIndex(t => t.id === fileId);
    if (tabIndex === -1) return;

    const wasActive = this.tabs[tabIndex].active;
    this.tabs.splice(tabIndex, 1);

    if (wasActive && this.tabs.length > 0) {
      const newActiveIndex = Math.max(0, tabIndex - 1);
      this.tabs[newActiveIndex].active = true;
      this.activeFileId = this.tabs[newActiveIndex].id;
    } else if (this.tabs.length === 0) {
      this.activeFileId = null;
      this.showWelcomeScreen();
    }

    this.renderTabs();
    this.updateActivePane();
    this.updateSidebarActive();
    this.updateTitleBar();
    if (wasActive) {
      this.setupScrollTracking();
      // Closing a tab isn't navigation: replace, don't add a history entry.
      this.syncUrl('replace');
    }
  }

  /** Back to "/" via history: show the welcome screen but keep open tabs. */
  private showWelcomeWithTabs() {
    this.tabs.forEach(t => t.active = false);
    this.activeFileId = null;
    this.showWelcomeScreen();
    this.renderTabs();
    this.updateActivePane();
    this.updateSidebarActive();
    this.syncUrl('none');
  }

  private showEditor() {
    const welcomeScreen = document.getElementById('welcome-screen');
    if (welcomeScreen) welcomeScreen.style.display = 'none';
    const editor = document.getElementById('editor');
    if (editor) editor.style.display = 'flex';
  }

  private showWelcomeScreen() {
    const welcomeScreen = document.getElementById('welcome-screen');
    const editor = document.getElementById('editor');
    if (welcomeScreen) welcomeScreen.style.display = 'flex';
    if (editor) editor.style.display = 'none';
    const titleElement = document.getElementById('titlebar-filename');
    if (titleElement) titleElement.textContent = 'Welcome';
    const statusPos = document.getElementById('status-position');
    if (statusPos) statusPos.textContent = 'Ln 1, Col 1';
  }

  // ─── Tab rendering ─────────────────────────────────────────────────────────
  private renderTabs() {
    const tabList = document.getElementById('tab-list');
    if (!tabList) return;
    tabList.innerHTML = '';

    this.tabs.forEach(tab => {
      const tabEl = document.createElement('div');
      tabEl.className = `tab-item${tab.active ? ' active' : ''}`;
      tabEl.dataset.tabId = tab.id;
      tabEl.innerHTML = tabInnerHtml(tab);

      // Left-click: activate
      tabEl.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).closest('.tab-close')) return;
        this.activateTab(tab.id);
      });
      // Middle-click: close
      tabEl.addEventListener('auxclick', (e) => {
        if (e.button === 1) { e.preventDefault(); this.closeTab(tab.id); }
      });
      // Close button
      tabEl.querySelector('.tab-close')?.addEventListener('click', (e) => {
        e.stopPropagation();
        this.closeTab(tab.id);
      });

      tabList.appendChild(tabEl);
    });
  }

  private activateTab(fileId: string, mode: HistoryMode = 'push') {
    const tab = this.tabs.find(t => t.id === fileId);
    if (!tab) return;
    this.tabs.forEach(t => t.active = false);
    tab.active = true;
    this.activeFileId = fileId;
    this.showEditor();
    this.renderTabs();
    this.updateActivePane();
    this.updateSidebarActive();
    this.updateTitleBar();
    this.setupScrollTracking();
    this.syncUrl(mode);
  }

  private updateActivePane() {
    document.querySelectorAll<HTMLElement>('.editor-pane.active').forEach(pane => pane.classList.remove('active'));

    if (!this.activeFileId) return;
    const activePane = document.querySelector<HTMLElement>(`.editor-pane[data-pane-id="${this.activeFileId}"]`);
    if (!activePane) return;

    // Lazy-load the resume PDF the first time its pane is shown.
    const iframe = activePane.querySelector<HTMLIFrameElement>('iframe[data-src]');
    if (iframe && !iframe.getAttribute('src')) iframe.src = iframe.dataset.src!;

    void activePane.offsetWidth; // force reflow so fade re-triggers
    activePane.classList.add('active');
    scrollerOf(activePane).scrollTop = 0;
  }

  private updateSidebarActive() {
    document.querySelectorAll<HTMLElement>('.file-item').forEach(item => {
      item.classList.remove('active');
      item.removeAttribute('aria-current');
    });

    if (this.activeFileId) {
      const activeFile = document.querySelector<HTMLElement>(`.file-item[data-file-id="${this.activeFileId}"]`);
      if (activeFile) {
        activeFile.classList.add('active');
        activeFile.setAttribute('aria-current', 'page');
        activeFile.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }

  private updateTitleBar() {
    const titleElement = document.getElementById('titlebar-filename');
    if (titleElement) {
      const activeTab = this.tabs.find(t => t.active);
      titleElement.textContent = activeTab?.name || 'Welcome';
    }
  }

  // ─── Status bar scroll tracking ──────────────────────────────────────────
  private setupScrollTracking() {
    const pane = document.querySelector<HTMLElement>(`.editor-pane[data-pane-id="${this.activeFileId}"]`);
    const statusPos = document.getElementById('status-position');
    if (!pane || !statusPos) return;
    const scroller = scrollerOf(pane);

    const old = (scroller as any)._scrollHandler;
    if (old) scroller.removeEventListener('scroll', old);

    const handler = () => {
      const line = Math.floor(scroller.scrollTop / 22) + 1;
      statusPos.textContent = `Ln ${line}, Col 1`;
    };
    (scroller as any)._scrollHandler = handler;
    scroller.addEventListener('scroll', handler, { passive: true });
    handler();
  }
}

// Initialize VS Code when DOM is ready
const vscode = new VSCodeState();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => vscode.init());
} else {
  vscode.init();
}

export { vscode };
