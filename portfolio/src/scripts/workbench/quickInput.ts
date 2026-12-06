// Quick input: Go to File (⌘P), commands (>), symbols (@), go to line (:), help (?).
import { codicon, fileIcon } from '../../icons/icon';
import { explorerFiles, editorName, WELCOME_ID } from '../../data/portfolioFiles';
import { escapeHtml, wsFile } from './data';
import { paletteCommands, paletteLabel, runCommand } from './commands';
import { getActive, openEditor, recentIds, revealHeading, revealLine, modeOf, setMode } from './editor';
import { kindOf } from './markup';
import { closeDrawerOnMobile } from './layout';

interface Item {
  label: string;
  description?: string;
  icon?: string;
  keys?: string;
  /** Separator label shown above this item. */
  group?: string;
  indent?: number;
  run: () => void;
}

interface Match { score: number; spans: [number, number][] }

/** Case-insensitive fuzzy match: contiguous substrings rank first, then subsequences. */
function fuzzy(query: string, text: string): Match | null {
  if (!query) return { score: 0, spans: [] };
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  const at = t.indexOf(q);
  if (at >= 0) return { score: at === 0 ? 0 : 1 + at / 100, spans: [[at, at + q.length]] };
  const spans: [number, number][] = [];
  let ti = 0;
  for (const ch of q) {
    if (ch === ' ') continue;
    const found = t.indexOf(ch, ti);
    if (found < 0) return null;
    const last = spans[spans.length - 1];
    if (last && last[1] === found) last[1]++;
    else spans.push([found, found + 1]);
    ti = found + 1;
  }
  return { score: 10 + spans.length, spans };
}

function highlight(text: string, spans: [number, number][]): string {
  let out = '';
  let last = 0;
  for (const [a, b] of spans) {
    out += escapeHtml(text.slice(last, a)) + `<b>${escapeHtml(text.slice(a, b))}</b>`;
    last = b;
  }
  return out + escapeHtml(text.slice(last));
}

const keysHtml = (keys?: string) =>
  keys ? `<span class="keys">${keys.split(' ').map(chord => [...chord].map(k => `<kbd>${escapeHtml(k)}</kbd>`).join('')).join('&nbsp;')}</span>` : '';

let open: { el: HTMLElement; input: HTMLInputElement; close: () => void; set: (v: string) => void } | null = null;

export function showQuickInput(initial = '') {
  if (open) { open.set(initial); return; }
  const restoreFocus = document.activeElement as HTMLElement | null;

  const el = document.createElement('div');
  el.className = 'quick-input';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Quick input');
  el.innerHTML = `<div class="input-box"><input type="text" spellcheck="false" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="quick-list" aria-autocomplete="list" /></div><div class="quick-list" id="quick-list" role="listbox"></div>`;
  const input = el.querySelector('input')!;
  const list = el.querySelector<HTMLElement>('.quick-list')!;
  document.getElementById('workbench')!.appendChild(el);

  let items: Item[] = [];
  let focused = 0;

  const close = (restore = true) => {
    if (!open) return;
    open = null;
    el.remove();
    document.removeEventListener('mousedown', onOutside, true);
    if (restore) restoreFocus?.focus({ preventScroll: true });
  };
  const onOutside = (e: Event) => { if (!el.contains(e.target as Node)) close(); };

  function render() {
    const value = input.value;
    const prefix = /^[>@:?]/.test(value) ? value[0] : '';
    const query = value.slice(prefix ? 1 : 0).trim();
    items = [];
    let placeholder = 'Search files by name (append : to go to line or @ to go to symbol)';
    let empty = 'No matching results';

    if (prefix === '>') {
      placeholder = '';
      const matched = paletteCommands()
        .map(c => ({ c, m: fuzzy(query, paletteLabel(c)) }))
        .filter(x => x.m)
        .sort((a, b) => a.m!.score - b.m!.score);
      items = matched.map(({ c, m }) => ({ label: highlight(paletteLabel(c), m!.spans), keys: c.keys, run: () => runCommand(c.id) }));
      empty = 'No matching commands';
    } else if (prefix === '@') {
      const id = getActive();
      const doc = kindOf(id) === 'markdown' ? wsFile(id) : undefined;
      const headings = doc?.headings ?? [];
      items = headings
        .map(h => ({ h, m: fuzzy(query, h.text) }))
        .filter(x => x.m)
        .map(({ h, m }, i) => ({
          label: highlight(h.text, m!.spans),
          icon: codicon('symbol-string'),
          description: `H${h.depth}`,
          indent: query ? 0 : h.depth - 1,
          group: i === 0 ? `symbols (${headings.length})` : undefined,
          run: () => revealHeading(id!, h.slug, { flash: true }),
        }));
      empty = doc ? 'No matching symbols' : 'The active editor cannot provide symbol information.';
    } else if (prefix === ':') {
      const id = getActive();
      const doc = kindOf(id) === 'markdown' ? wsFile(id) : undefined;
      if (!doc) empty = 'Open a text editor first to go to a line.';
      else {
        const total = doc.lines.length;
        const n = parseInt(query, 10);
        const valid = n >= 1 && n <= total;
        items = [{
          label: valid ? `Go to line ${n}.` : `Current Line: ${paneLine(id!)}. Type a line number between 1 and ${total} to navigate to.`,
          run: () => {
            if (!valid) return;
            if (modeOf(id) === 'preview') setMode('source', id);
            revealLine(id!, n, { flash: true });
          },
        }];
      }
    } else if (prefix === '?') {
      items = [
        { label: '…', description: 'Go to File', run: () => set('') },
        { label: '>', description: 'Show and Run Commands', run: () => set('>') },
        { label: '@', description: 'Go to Symbol in Editor', run: () => set('@') },
        { label: ':', description: 'Go to Line/Column', run: () => set(':') },
      ];
    } else {
      // Files: recently opened first, then the rest of the workspace.
      const recent = recentIds();
      const all = [WELCOME_ID, ...explorerFiles.map(f => f.id)];
      const ordered = [...recent, ...all.filter(id => !recent.includes(id))];
      const matched = ordered
        .map(id => ({ id, name: editorName(id), m: fuzzy(query, editorName(id)) }))
        .filter(x => x.m);
      if (query) matched.sort((a, b) => a.m!.score - b.m!.score);
      let shownFiles = false;
      items = matched.map(({ id, name, m }, i) => {
        const isRecent = !query && recent.includes(id);
        let group: string | undefined;
        if (!query && i === 0 && isRecent) group = 'recently opened';
        else if (!query && !isRecent && !shownFiles) { group = 'files'; }
        if (!isRecent) shownFiles = true;
        return {
          label: highlight(name, m!.spans),
          icon: fileIcon(name),
          description: id === WELCOME_ID ? '' : '0xdps',
          group,
          run: () => { openEditor(id, { preview: true }); closeDrawerOnMobile(); },
        };
      });
      if (query && matched.length === 0) {
        // Fall back to symbols across the workspace: "zynga" finds experience.md › Zynga.
        const symbolMatches: Item[] = [];
        for (const f of explorerFiles) {
          for (const h of wsFile(f.id)?.headings ?? []) {
            const m = fuzzy(query, h.text);
            if (m && m.score < 10) symbolMatches.push({
              label: highlight(h.text, m.spans),
              icon: codicon('symbol-string'),
              description: f.name,
              group: symbolMatches.length === 0 ? 'symbols in workspace' : undefined,
              run: () => { openEditor(f.id, { preview: true, hash: `#${h.slug}` }); closeDrawerOnMobile(); },
            });
          }
        }
        items = symbolMatches;
      }
    }

    input.placeholder = prefix ? '' : placeholder;
    input.setAttribute('aria-label', prefix === '>' ? 'Type the name of a command to run.' : placeholder);
    focused = Math.min(focused, Math.max(items.length - 1, 0));
    list.innerHTML = items.length
      ? items.map((it, i) =>
        (it.group ? `<div class="quick-separator">${escapeHtml(it.group)}</div>` : '')
        + `<div class="quick-row${i === focused ? ' is-focused' : ''}" role="option" id="quick-${i}" data-index="${i}" aria-selected="${i === focused}"${it.indent ? ` style="padding-left:${11 + it.indent * 14}px"` : ''}>`
        + (it.icon ?? '')
        + `<span class="label">${it.label}</span>`
        + (it.description ? `<span class="description">${escapeHtml(it.description)}</span>` : '')
        + keysHtml(it.keys)
        + `</div>`).join('')
      : `<div class="quick-empty">${escapeHtml(empty)}</div>`;
    input.setAttribute('aria-activedescendant', items.length ? `quick-${focused}` : '');
  }

  const paneLine = (id: string) => document.querySelector<HTMLElement>(`.editor-pane[data-pane-id="${id}"]`)?.dataset.line ?? '1';

  function focusRow(i: number) {
    if (!items.length) return;
    focused = (i + items.length) % items.length;
    list.querySelectorAll('.quick-row').forEach(r => {
      const on = Number((r as HTMLElement).dataset.index) === focused;
      r.classList.toggle('is-focused', on);
      r.setAttribute('aria-selected', String(on));
      if (on) (r as HTMLElement).scrollIntoView({ block: 'nearest' });
    });
    input.setAttribute('aria-activedescendant', `quick-${focused}`);
  }

  function accept(i = focused) {
    const item = items[i];
    if (!item) return;
    const keepOpen = input.value.startsWith('?');
    if (!keepOpen) close(false);
    item.run();
  }

  function set(value: string) {
    input.value = value;
    focused = 0;
    render();
    input.focus();
  }

  input.addEventListener('input', () => { focused = 0; render(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')) { e.preventDefault(); focusRow(focused + 1); }
    else if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')) { e.preventDefault(); focusRow(focused - 1); }
    else if (e.key === 'PageDown') { e.preventDefault(); focusRow(Math.min(focused + 10, items.length - 1)); }
    else if (e.key === 'PageUp') { e.preventDefault(); focusRow(Math.max(focused - 10, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); accept(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === 'Tab') { e.preventDefault(); }
  });
  list.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus in the input
  list.addEventListener('click', (e) => {
    const row = (e.target as Element).closest<HTMLElement>('.quick-row');
    if (row) accept(Number(row.dataset.index));
  });
  list.addEventListener('mousemove', (e) => {
    const row = (e.target as Element).closest<HTMLElement>('.quick-row');
    if (row && Number(row.dataset.index) !== focused) focusRow(Number(row.dataset.index));
  });

  open = { el, input, close, set };
  setTimeout(() => document.addEventListener('mousedown', onOutside, true));
  set(initial);
}

export const closeQuickInput = () => open?.close();
export const quickInputOpen = () => !!open;
