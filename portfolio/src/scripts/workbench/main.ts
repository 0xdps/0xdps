// Workbench runtime entry: registers commands, keybindings, menus and wires the DOM.
import { RESUME_PDF, WELCOME_ID, editorName, fileHref } from '../../data/portfolioFiles';
import { LINKS } from '../../data/career';
import { registerCommands, runCommand, type Command } from './commands';
import { store, isPlainClick } from './data';
import {
  initEditor, openEditor, closeEditor, closeAll, closeOthers, closeToTheRight, pin, isPreviewTab,
  getActive, setMode, modeOf, toggleMode, copyLink, copyRelativePath, openInBrowserTab, handleLink,
  onEditorChange,
} from './editor';
import { kindOf } from './markup';
import {
  initLayout, showView, toggleSidebar, setPanel, panelVisible, showPanelTab, toggleMaximized,
  togglePane, setDrawer, closeDrawerOnMobile,
} from './layout';
import { initSearch, clearSearch, collapseSearch, searchFor } from './search';
import { showQuickInput, quickInputOpen } from './quickInput';
import { initTerminal, toggleTerminal, newTerminal, killTerminal, runInTerminal, focusTerminal } from './terminal';
import { showMenu, closeMenu, type MenuItem } from './menu';
import { notify } from './notify';
import { download } from './share';
import { log } from './output';

const openUrl = (url: string) => window.open(url, url.startsWith('mailto:') ? '_self' : '_blank', 'noopener');

// ─── Walkthroughs ───────────────────────────────────────────────────────────

const TOUR = ['intro', 'experience', 'projects', 'skills'];
const visited = new Set<string>((store.get('tour') ?? '').split(',').filter(Boolean));

function updateTour() {
  const bar = document.getElementById('tour-progress');
  if (bar) bar.style.width = `${(TOUR.filter(id => visited.has(id)).length / TOUR.length) * 100}%`;
}

function startTour() {
  const next = TOUR.find(id => !visited.has(id)) ?? TOUR[0];
  openEditor(next);
  tourNotice(next);
}

function tourNotice(id: string) {
  const i = TOUR.indexOf(id);
  const after = TOUR[i + 1];
  notify(`Get to know Devendra — step ${i + 1} of ${TOUR.length}: ${editorName(id)}`, {
    timeout: 7000,
    actions: after
      ? [{ label: `Next: ${editorName(after)}`, run: () => { openEditor(after); tourNotice(after); } }]
      : [{ label: 'Work with me', run: () => runCommand('walkthrough.hire') }],
  });
}

// ─── Commands ───────────────────────────────────────────────────────────────

const commands: Command[] = [
  { id: 'quickOpen', label: 'Go to File…', keys: '⌘P', run: () => showQuickInput('') },
  { id: 'commands', label: 'Show All Commands', keys: '⇧⌘P', run: () => showQuickInput('>') },
  { id: 'quickOpen.symbol', label: 'Go to Symbol in Editor…', keys: '⇧⌘O', run: () => showQuickInput('@') },
  { id: 'quickOpen.line', label: 'Go to Line/Column…', keys: '⌃G', run: () => showQuickInput(':') },

  { id: 'view.toggleSidebar', category: 'View', label: 'Toggle Primary Side Bar Visibility', keys: '⌘B', run: toggleSidebar },
  { id: 'view.togglePanel', category: 'View', label: 'Toggle Panel Visibility', keys: '⌘J', run: () => setPanel(!panelVisible()) },
  { id: 'panel.maximize', category: 'View', label: 'Toggle Maximized Panel', run: toggleMaximized },
  { id: 'panel.problems', category: 'View', label: 'Focus Problems', keys: '⇧⌘M', run: () => showPanelTab('problems') },
  { id: 'panel.output', category: 'View', label: 'Toggle Output', keys: '⇧⌘U', run: () => showPanelTab('output') },
  { id: 'view.explorer', category: 'View', label: 'Show Explorer', keys: '⇧⌘E', run: () => showView('explorer') },
  { id: 'view.search', category: 'View', label: 'Show Search', keys: '⇧⌘F', run: () => { searchFor(getSelection()?.toString().trim().split('\n')[0] ?? ''); showView('search'); } },
  { id: 'view.scm', category: 'View', label: 'Show Source Control', keys: '⌃⇧G', run: () => showView('scm') },
  { id: 'view.debug', category: 'View', label: 'Show Run and Debug', keys: '⇧⌘D', run: () => showView('debug') },
  { id: 'view.extensions', category: 'View', label: 'Show Extensions', keys: '⇧⌘X', run: () => showView('extensions') },

  { id: 'terminal.toggle', category: 'View', label: 'Toggle Terminal', keys: '⌃`', run: toggleTerminal },
  { id: 'terminal.new', category: 'Terminal', label: 'Create New Terminal', keys: '⌃⇧`', run: newTerminal },
  { id: 'terminal.kill', category: 'Terminal', label: 'Kill the Active Terminal Instance', run: killTerminal },
  { id: 'debug.start', category: 'Debug', label: 'Start Debugging (npm run hire)', keys: 'F5', run: () => runInTerminal('npm run hire') },

  { id: 'markdown.showPreview', category: 'Markdown', label: 'Open Preview', keys: '⇧⌘V', run: () => setMode(modeOf() === 'preview' ? 'source' : 'preview') },
  { id: 'markdown.showSource', category: 'Markdown', label: 'Show Source', run: () => setMode('source') },
  { id: 'markdown.split', category: 'Markdown', label: 'Open Preview to the Side', keys: '⌘K V', run: () => setMode(modeOf() === 'split' ? 'preview' : 'split') },
  { id: 'markdown.toggle', label: 'Toggle Preview', hidden: true, run: toggleMode },

  { id: 'editor.copyLink', category: 'File', label: 'Copy Link to Active Editor', run: () => copyLink() },
  { id: 'editor.copyPath', category: 'File', label: 'Copy Relative Path of Active File', keys: '⌥⇧⌘C', run: () => copyRelativePath() },
  { id: 'editor.close', category: 'View', label: 'Close Editor', keys: '⌥⌘W', run: () => { const id = getActive(); if (id) closeEditor(id); } },
  { id: 'editor.closeAll', category: 'View', label: 'Close All Editors', run: closeAll },
  { id: 'editor.closeOthers', category: 'View', label: 'Close Other Editors', run: () => { const id = getActive(); if (id) closeOthers(id); } },
  { id: 'editor.keep', category: 'View', label: 'Keep Editor', keys: '⌘K ↵', run: () => { const id = getActive(); if (id) pin(id); } },
  { id: 'nav.back', category: 'Go', label: 'Back', keys: '⌃-', run: () => history.back() },
  { id: 'nav.forward', category: 'Go', label: 'Forward', keys: '⌃⇧-', run: () => history.forward() },

  { id: 'resume.open', category: 'Resume', label: 'Open résumé', run: () => openEditor('resume') },
  { id: 'resume.download', category: 'Resume', label: 'Download PDF', run: () => download(RESUME_PDF) },
  { id: 'contact.email', category: 'Contact', label: 'Send an Email', run: () => openUrl(`mailto:${LINKS.email}`) },
  { id: 'contact.book', category: 'Contact', label: 'Book a Session on Topmate', run: () => openUrl(LINKS.topmate) },
  { id: 'social.github', category: 'Contact', label: 'Open GitHub Profile', run: () => openUrl(LINKS.github) },
  { id: 'social.linkedin', category: 'Contact', label: 'Open LinkedIn Profile', run: () => openUrl(LINKS.linkedin) },
  { id: 'social.twitter', category: 'Contact', label: 'Open X / Twitter Profile', run: () => openUrl(LINKS.twitter) },
  { id: 'social.medium', category: 'Contact', label: 'Read on Medium', run: () => openUrl(LINKS.medium) },
  { id: 'social.repo', category: 'Git', label: 'Open Repository on GitHub', run: () => openUrl(LINKS.repo) },

  { id: 'welcome.open', category: 'Help', label: 'Welcome', run: () => openEditor(WELCOME_ID) },
  { id: 'walkthrough.tour', category: 'Help', label: 'Walkthrough: Get to know Devendra', run: startTour },
  { id: 'walkthrough.hire', category: 'Help', label: 'Walkthrough: Work with me', run: () => {
    openEditor('services');
    notify('Mentorship, mock interviews and system design reviews — pick what helps.', {
      timeout: 9000,
      actions: [
        { label: 'Book a Session', run: () => openUrl(LINKS.topmate) },
        { label: 'Download Résumé', run: () => download(RESUME_PDF) },
      ],
    });
  } },
  { id: 'walkthrough.tips', category: 'Help', label: 'Walkthrough: Find your way around', run: () => showQuickInput('?') },
  { id: 'help.shortcuts', category: 'Help', label: 'Keyboard Shortcuts Reference', run: () => showQuickInput('>') },
  { id: 'help.about', category: 'Help', label: 'About', run: () => notify(
    `0xdps — the portfolio of Devendra Pratap Singh, built with Astro and Shiki. Icons: <a href="https://github.com/microsoft/vscode-codicons" target="_blank" rel="noopener">Codicons</a> by Microsoft (CC BY 4.0). Not affiliated with Microsoft or Visual Studio Code.`,
    { html: true, timeout: 12000, actions: [{ label: 'View Source', run: () => openUrl(LINKS.repo) }] },
  ) },

  // Buttons only.
  { id: 'workspace.readonly', label: 'Read-only', hidden: true, run: () => notify('This workspace is read-only — it’s a portfolio. Want something added? Send me an email.', {
    actions: [{ label: 'Send Email', run: () => openUrl(`mailto:${LINKS.email}`) }],
  }) },
  { id: 'workspace.refresh', label: 'Refresh', hidden: true, run: () => log('Explorer refreshed') },
  { id: 'workspace.collapse', label: 'Collapse', hidden: true, run: () => togglePane('folder') },
  { id: 'outline.collapse', label: 'Collapse outline', hidden: true, run: () => togglePane('outline') },
  { id: 'search.clear', label: 'Clear search', hidden: true, run: clearSearch },
  { id: 'search.collapse', label: 'Collapse search', hidden: true, run: collapseSearch },
  { id: 'ports.forward', label: 'Forward a Port', hidden: true, run: () => notify('Nothing to forward — this is a static site served from the edge.') },
  { id: 'notifications.show', label: 'Notifications', hidden: true, run: () => notify('No new notifications.', { timeout: 2500 }) },
];

// ─── Menus ──────────────────────────────────────────────────────────────────

function editorMenu(id: string, where: 'tab' | 'explorer' | 'more'): MenuItem[] {
  const kind = kindOf(id);
  const items: MenuItem[] = [];
  if (where === 'explorer') {
    items.push({ label: 'Open', run: () => openEditor(id) });
    items.push({ label: 'Open in New Browser Tab', run: () => openInBrowserTab(id) });
    items.push({ separator: true });
  }
  if (where === 'more' && kind === 'markdown') {
    const mode = modeOf(id);
    items.push({ label: mode === 'preview' ? 'Show Source' : 'Open Preview', keys: '⇧⌘V', run: toggleMode });
    items.push({ label: mode === 'split' ? 'Close Preview to the Side' : 'Open Preview to the Side', keys: '⌘K V', run: () => runCommand('markdown.split') });
    items.push({ separator: true });
  }
  if (where === 'tab' || where === 'more') {
    items.push({ label: 'Close', keys: '⌥⌘W', run: () => closeEditor(id) });
    items.push({ label: 'Close Others', run: () => closeOthers(id) });
    if (where === 'tab') items.push({ label: 'Close to the Right', run: () => closeToTheRight(id) });
    items.push({ label: 'Close All', run: closeAll });
    items.push({ separator: true });
  }
  if (kind !== 'notfound') items.push({ label: 'Copy Link', run: () => copyLink(id) });
  if (kind === 'markdown' || kind === 'pdf') items.push({ label: 'Copy Relative Path', keys: '⌥⇧⌘C', run: () => copyRelativePath(id) });
  if (where !== 'explorer' && kind !== 'notfound') items.push({ label: 'Open in New Browser Tab', run: () => openInBrowserTab(id) });
  if (kind === 'pdf') items.push({ separator: true }, { label: 'Download', run: () => download(RESUME_PDF) });
  if (where === 'tab' && isPreviewTab(id)) items.push({ separator: true }, { label: 'Keep Open', keys: '⌘K ↵', run: () => pin(id) });
  return items;
}

const menus: Record<string, () => MenuItem[]> = {
  accounts: () => [
    { header: 'Devendra Pratap Singh (0xdps)' },
    { separator: true },
    { label: 'GitHub', run: () => openUrl(LINKS.github) },
    { label: 'LinkedIn', run: () => openUrl(LINKS.linkedin) },
    { label: 'X / Twitter', run: () => openUrl(LINKS.twitter) },
    { label: 'Medium', run: () => openUrl(LINKS.medium) },
    { separator: true },
    { label: 'Book a Session…', run: () => openUrl(LINKS.topmate) },
    { label: 'Send an Email…', run: () => openUrl(`mailto:${LINKS.email}`) },
  ],
  manage: () => [
    { label: 'Command Palette…', keys: '⇧⌘P', run: () => showQuickInput('>') },
    { label: 'Go to File…', keys: '⌘P', run: () => showQuickInput('') },
    { separator: true },
    { label: 'Toggle Terminal', keys: '⌃`', run: toggleTerminal },
    { label: 'Keyboard Shortcuts', run: () => showQuickInput('>') },
    { separator: true },
    { label: 'Welcome', run: () => openEditor(WELCOME_ID) },
    { label: 'About', run: () => runCommand('help.about') },
  ],
  'explorer-more': () => [
    { label: 'Collapse Folders in Explorer', run: () => togglePane('folder') },
    { label: 'Refresh Explorer', run: () => log('Explorer refreshed') },
    { separator: true },
    { label: 'Toggle Outline', run: () => togglePane('outline') },
    { label: 'Toggle Timeline', run: () => togglePane('timeline') },
  ],
  more: () => {
    const id = getActive();
    return id ? editorMenu(id, 'more') : [];
  },
};

// ─── Keybindings ────────────────────────────────────────────────────────────

const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
let chord = 0; // ⌘K pressed: waiting for the second key

function onKeydown(e: KeyboardEvent) {
  const mod = isMac ? e.metaKey : e.ctrlKey;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const inField = (e.target as Element).closest?.('input, textarea, [contenteditable="true"]');

  if (chord) {
    clearTimeout(chord);
    chord = 0;
    if (key === 'v') { e.preventDefault(); return runCommand('markdown.split'); }
    if (key === 'Enter') { e.preventDefault(); return runCommand('editor.keep'); }
  }
  const run = (id: string) => { e.preventDefault(); runCommand(id); };

  if (mod && !e.altKey) {
    if (key === 'k' && !e.shiftKey) { e.preventDefault(); chord = window.setTimeout(() => { chord = 0; }, 1500); return; }
    if (key === 'p') return run(e.shiftKey ? 'commands' : 'quickOpen');
    if (key === 'b' && !e.shiftKey) return run('view.toggleSidebar');
    if (key === 'j' && !e.shiftKey) return run('view.togglePanel');
    if (e.shiftKey) {
      const map: Record<string, string> = { e: 'view.explorer', f: 'view.search', d: 'view.debug', x: 'view.extensions', v: 'markdown.showPreview', o: 'quickOpen.symbol', m: 'panel.problems', u: 'panel.output' };
      if (map[key]) return run(map[key]);
    }
  }
  if (mod && e.altKey && key === 'w') return run('editor.close');
  if (mod && e.altKey && e.shiftKey && e.code === 'KeyC') return run('editor.copyPath');
  if (e.ctrlKey && !e.metaKey) {
    if (e.code === 'Backquote') return run(e.shiftKey ? 'terminal.new' : 'terminal.toggle');
    if (e.code === 'Minus') return run(e.shiftKey ? 'nav.forward' : 'nav.back');
    if (key === 'g' && e.shiftKey) return run('view.scm');
    if (key === 'g' && !e.shiftKey && !inField) return run('quickOpen.line');
  }
  if (key === 'F1') return run('commands');
  if (key === 'F5' && !mod) return run('debug.start');
  if (key === 'Escape' && !quickInputOpen()) {
    if (document.getElementById('workbench')!.classList.contains('drawer-open')) setDrawer(false);
  }
}

// ─── Clicks ─────────────────────────────────────────────────────────────────

function onClick(e: MouseEvent) {
  const target = e.target as Element;

  const command = target.closest<HTMLElement>('[data-command]');
  if (command) { e.preventDefault(); return runCommand(command.dataset.command!); }

  const menu = target.closest<HTMLElement>('[data-menu]');
  if (menu) { e.preventDefault(); return showMenu(menus[menu.dataset.menu!]?.() ?? [], 0, 0, menu); }

  const more = target.closest<HTMLElement>('[data-editor-action="more"]');
  if (more) return showMenu(menus.more(), 0, 0, more);

  const activity = target.closest<HTMLElement>('.activity-item[data-view]');
  if (activity) return showView(activity.dataset.view!, { toggle: true });

  const viewOpen = target.closest<HTMLElement>('[data-view-open]');
  if (viewOpen) return showView(viewOpen.dataset.viewOpen!);

  const panelTab = target.closest<HTMLElement>('[data-panel-tab]');
  if (panelTab) {
    showPanelTab(panelTab.dataset.panelTab!);
    if (panelTab.dataset.panelTab === 'terminal') focusTerminal();
    return;
  }

  const walkthrough = target.closest<HTMLElement>('[data-walkthrough]');
  if (walkthrough) return runCommand(`walkthrough.${walkthrough.dataset.walkthrough}`);

  const link = target.closest<HTMLAnchorElement>('a[href]');
  if (link) handleLink(link, e);
}

function onContextMenu(e: MouseEvent) {
  const target = e.target as Element;
  const row = target.closest<HTMLElement>('.sidebar-view[data-view="explorer"] .tree-row[data-file-id]');
  const tab = target.closest<HTMLElement>('.tab[data-tab-id]');
  const id = row?.dataset.fileId ?? tab?.dataset.tabId;
  if (!id) return;
  e.preventDefault();
  showMenu(editorMenu(id, row ? 'explorer' : 'tab'), e.clientX, e.clientY);
}

// ─── Start ──────────────────────────────────────────────────────────────────

registerCommands(commands);
initLayout();
initEditor();
initSearch();
initTerminal();

document.addEventListener('click', onClick);
document.addEventListener('contextmenu', onContextMenu);
document.addEventListener('keydown', onKeydown);

// Explorer: double-click keeps the preview tab open (pins it).
document.addEventListener('dblclick', (e) => {
  const row = (e.target as Element).closest<HTMLElement>('.sidebar-view[data-view="explorer"] .tree-row[data-file-id]');
  if (row && isPlainClick(e)) pin(row.dataset.fileId!);
});

// Breadcrumb root reveals the explorer; the file crumb lists its symbols.
document.addEventListener('crumb', (e) => {
  const which = (e as CustomEvent).detail;
  if (which === 'root') showView('explorer');
  else if (which === 'file') showQuickInput('@');
});

// Welcome page: "Show welcome page on startup".
const startup = document.getElementById('welcome-on-startup') as HTMLInputElement | null;
if (startup) {
  startup.checked = store.get('welcomeOnStartup') !== 'false';
  startup.addEventListener('change', () => store.set('welcomeOnStartup', String(startup.checked)));
}

// Walkthrough progress follows the files you open.
onEditorChange((id) => {
  closeMenu();
  if (id && TOUR.includes(id) && !visited.has(id)) {
    visited.add(id);
    store.set('tour', [...visited].join(','));
  }
  updateTour();
});
updateTour();

// Resume links in the terminal & elsewhere still work when JS handles them;
// keep the drawer closed after any in-app navigation on phones.
window.addEventListener('popstate', closeDrawerOnMobile);

log(`Workbench ready — ${location.pathname === '/' ? 'Welcome' : fileHref(getActive() ?? WELCOME_ID)}`);
