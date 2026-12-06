// Search view (⇧⌘F) across every file in the workspace, and the Extensions filter.
import { codicon, fileIcon } from '../../icons/icon';
import { fileHref } from '../../data/portfolioFiles';
import { workspace, escapeHtml, isPlainClick } from './data';
import { revealMatch } from './editor';
import { closeDrawerOnMobile } from './layout';

const $ = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

const options = { case: false, word: false, regex: false };
let pattern: RegExp | null = null;

function buildPattern(query: string): RegExp | null {
  if (!query) return null;
  let source = options.regex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (options.word) source = `\\b${source}\\b`;
  try {
    const re = new RegExp(source, options.case ? 'g' : 'gi');
    return re.test('') ? null : re; // reject patterns that match empty strings
  } catch {
    return null;
  }
}

/** One line of context around the first match, VS Code style. */
function preview(line: string, re: RegExp): string {
  const text = line.replace(/^\s+/, '');
  re.lastIndex = 0;
  let out = '';
  let last = 0;
  let m: RegExpExecArray | null;
  let first = -1;
  while ((m = re.exec(text))) {
    if (first < 0) first = m.index;
    out += escapeHtml(text.slice(last, m.index)) + `<mark>${escapeHtml(m[0])}</mark>`;
    last = m.index + m[0].length;
  }
  out += escapeHtml(text.slice(last));
  // Trim long leading context so the match stays visible.
  if (first > 14) {
    const cut = first - 10;
    const visible = escapeHtml(text.slice(0, cut)).length;
    out = '…' + out.slice(visible);
  }
  return out;
}

function run() {
  const input = $<HTMLInputElement>('#search-input');
  const results = $('#search-results');
  const summary = $('#search-summary');
  const query = input.value;
  pattern = buildPattern(query);
  if (!query) {
    results.innerHTML = '';
    summary.textContent = '';
    return;
  }
  if (!pattern) {
    results.innerHTML = '';
    summary.textContent = options.regex ? 'Invalid regular expression.' : '';
    return;
  }
  let total = 0;
  let files = 0;
  let html = '';
  for (const file of workspace.files) {
    const matches: string[] = [];
    let count = 0;
    file.lines.forEach((line, i) => {
      pattern!.lastIndex = 0;
      const n = line.match(pattern!)?.length ?? 0;
      if (!n) return;
      count += n;
      matches.push(
        `<a class="tree-row match-row" role="treeitem" href="${fileHref(file.id)}" data-match-file="${file.id}" data-match-line="${i + 1}" title="${escapeHtml(line.trim())}">`
        + `<span class="label">${preview(line, pattern!)}</span></a>`,
      );
    });
    if (!count) continue;
    total += count;
    files++;
    html += `<div class="search-group is-expanded" role="group">`
      + `<div class="tree-row search-file" role="treeitem" aria-expanded="true" tabindex="0">`
      + `<span class="twistie">${codicon('chevron-down')}</span>${fileIcon(file.name)}`
      + `<span class="label">${escapeHtml(file.name)}</span><span class="description">0xdps</span>`
      + `<span class="badge">${count}</span></div>`
      + `<div class="search-matches">${matches.join('')}</div></div>`;
  }
  results.innerHTML = html;
  summary.textContent = total
    ? `${total} result${total === 1 ? '' : 's'} in ${files} file${files === 1 ? '' : 's'}`
    : 'No results found. Review your settings for configured exclusions and check your gitignore files.';
}

export function clearSearch() {
  const input = $<HTMLInputElement>('#search-input');
  input.value = '';
  run();
  input.focus();
}

export function collapseSearch() {
  document.querySelectorAll<HTMLElement>('.search-group').forEach(g => setGroup(g, false));
}

function setGroup(group: HTMLElement, expanded: boolean) {
  group.classList.toggle('is-expanded', expanded);
  group.querySelector('.search-file')?.setAttribute('aria-expanded', String(expanded));
}

export function initSearch() {
  const input = $<HTMLInputElement>('#search-input');
  let timer = 0;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = window.setTimeout(run, 120);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') run();
    if (e.key === 'Escape' && input.value) { e.stopPropagation(); clearSearch(); }
  });

  document.querySelectorAll<HTMLElement>('[data-search-toggle]').forEach(btn => btn.addEventListener('click', () => {
    const key = btn.dataset.searchToggle as keyof typeof options;
    options[key] = !options[key];
    btn.setAttribute('aria-pressed', String(options[key]));
    run();
    input.focus();
  }));
  document.addEventListener('keydown', (e) => {
    if (!e.altKey || !(e.metaKey || e.ctrlKey) || !input.closest('.sidebar-view')?.checkVisibility?.()) return;
    const key = ({ KeyC: 'case', KeyW: 'word', KeyR: 'regex' } as const)[e.code as 'KeyC' | 'KeyW' | 'KeyR'];
    if (!key) return;
    e.preventDefault();
    document.querySelector<HTMLElement>(`[data-search-toggle="${key}"]`)?.click();
  });

  $('#search-results').addEventListener('click', (e) => {
    const target = e.target as Element;
    const header = target.closest<HTMLElement>('.search-file');
    if (header) {
      const group = header.closest<HTMLElement>('.search-group')!;
      return setGroup(group, !group.classList.contains('is-expanded'));
    }
    const row = target.closest<HTMLAnchorElement>('.match-row');
    if (!row || !pattern || !isPlainClick(e as MouseEvent)) return;
    e.preventDefault();
    e.stopPropagation();
    document.querySelectorAll('.match-row.is-selected').forEach(r => r.classList.remove('is-selected'));
    row.classList.add('is-selected');
    revealMatch(row.dataset.matchFile!, Number(row.dataset.matchLine), pattern);
    closeDrawerOnMobile();
  });
  $('#search-results').addEventListener('keydown', (e) => {
    const header = (e.target as Element).closest<HTMLElement>('.search-file');
    if (header && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); header.click(); }
  });

  // Extensions: filter the list as you type.
  const filter = $<HTMLInputElement>('#extensions-filter');
  filter.addEventListener('input', () => {
    const q = filter.value.trim().toLowerCase();
    document.querySelectorAll<HTMLElement>('.ext-row').forEach(row => {
      row.hidden = !!q && !row.textContent!.toLowerCase().includes(q);
    });
  });
}

/** Open the Search view with a query (e.g. the current selection). */
export function searchFor(query: string) {
  const input = $<HTMLInputElement>('#search-input');
  if (query) { input.value = query; run(); }
}
