// A small zsh-like terminal for exploring the portfolio: ls, cat, open, git log, npm run hire…
import { explorerFiles, editorName, RESUME_PDF } from '../../data/portfolioFiles';
import { LINKS } from '../../data/career';
import { workspace, escapeHtml, prefersReducedMotion } from './data';
import { openEditor } from './editor';
import { setPanel, showPanelTab, showView } from './layout';
import { download } from './share';

const HOST = 'dps';
const files = () => explorerFiles.map(f => f.name);
const fileByName = (name: string) => explorerFiles.find(f => f.name.toLowerCase() === name.replace(/^\.\//, '').toLowerCase());

const COMMANDS = ['help', 'ls', 'cat', 'open', 'code', 'cd', 'pwd', 'whoami', 'echo', 'date', 'clear', 'history',
  'git', 'resume', 'contact', 'email', 'socials', 'npm', 'sudo', 'exit'];

let root: HTMLElement;
let input: HTMLInputElement | null = null;
const history: string[] = [];
let historyIndex = 0;
let started = false;
let busy = false;

const c = (cls: string, text: string) => `<span class="${cls}">${text}</span>`;
const link = (href: string, text = href) =>
  `<a href="${escapeHtml(href)}"${href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${escapeHtml(text)}</a>`;
const prompt = () =>
  `${c('t-green t-bold', '➜')}  ${c('t-cyan t-bold', '0xdps')} ${c('t-blue t-bold', 'git:(')}${c('t-red t-bold', 'trunk')}${c('t-blue t-bold', ')')} `;

function print(html = '') {
  const line = document.createElement('div');
  line.className = 'line';
  line.innerHTML = html;
  root.insertBefore(line, root.querySelector('.prompt-line'));
  scrollDown();
}
const scrollDown = () => { root.scrollTop = root.scrollHeight; };

function newPrompt() {
  const hadFocus = root.contains(document.activeElement);
  root.querySelector('.prompt-line')?.remove();
  const line = document.createElement('div');
  line.className = 'line prompt-line';
  line.innerHTML = `<span class="prompt">${prompt()}</span><input type="text" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Terminal input" />`;
  root.appendChild(line);
  input = line.querySelector('input');
  input!.addEventListener('keydown', onKey);
  if (hadFocus) input!.focus({ preventScroll: true });
  scrollDown();
}

function freeze(cmd: string) {
  const line = root.querySelector('.prompt-line');
  if (!line) return;
  line.classList.remove('prompt-line');
  line.innerHTML = `${prompt()}${escapeHtml(cmd)}`;
}

function greet() {
  const d = new Date();
  const when = d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).replace(/,/g, '');
  print(`Last login: ${when} on ttys000`);
  print(`Type ${c('t-yellow', 'help')} to see what you can do here.`);
  print();
}

export function focusTerminal() {
  if (!started) start();
  input?.focus({ preventScroll: true });
}

function start() {
  started = true;
  root.innerHTML = '';
  greet();
  newPrompt();
}

export function newTerminal() {
  started = false;
  history.length = 0;
  showPanelTab('terminal');
  focusTerminal();
}

export function killTerminal() {
  root.innerHTML = '';
  started = false;
  setPanel(false);
}

export function toggleTerminal() {
  const panel = document.getElementById('panel')!;
  const terminalShown = !panel.hidden && root.classList.contains('is-active');
  if (terminalShown && root.contains(document.activeElement)) { setPanel(false); return; }
  showPanelTab('terminal');
  focusTerminal();
}

/** Type and run a command, as if the visitor had (used by Run and Debug). */
export function runInTerminal(cmd: string) {
  showPanelTab('terminal');
  focusTerminal();
  if (busy || !input) return;
  input.value = cmd;
  submit();
}

function onKey(e: KeyboardEvent) {
  if (!input) return;
  if (e.key === 'Enter') { e.preventDefault(); submit(); }
  else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (historyIndex > 0) input.value = history[--historyIndex];
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    historyIndex = Math.min(historyIndex + 1, history.length);
    input.value = history[historyIndex] ?? '';
  } else if (e.key === 'Tab') {
    e.preventDefault();
    complete();
  } else if (e.ctrlKey && e.key === 'c') {
    e.preventDefault();
    freeze(`${input.value}^C`);
    newPrompt();
    input?.focus({ preventScroll: true });
  } else if (e.ctrlKey && e.key === 'l') {
    e.preventDefault();
    clear();
  }
}

function complete() {
  if (!input) return;
  const value = input.value;
  const parts = value.split(/\s+/);
  const word = parts[parts.length - 1];
  const pool = parts.length > 1 ? files() : COMMANDS;
  const hits = pool.filter(x => x.toLowerCase().startsWith(word.toLowerCase()));
  if (hits.length === 1) {
    parts[parts.length - 1] = hits[0] + (parts.length === 1 ? ' ' : '');
    input.value = parts.join(' ');
  } else if (hits.length > 1) {
    freeze(value);
    print(hits.join('  '));
    newPrompt();
    input!.value = value;
    input!.focus({ preventScroll: true });
  }
}

function clear() {
  root.querySelectorAll('.line:not(.prompt-line)').forEach(l => l.remove());
  input?.focus();
}

function submit() {
  if (!input) return;
  const cmd = input.value;
  freeze(cmd);
  if (cmd.trim()) {
    history.push(cmd);
  }
  historyIndex = history.length;
  const done = run(cmd.trim());
  if (done instanceof Promise) {
    busy = true;
    input = null;
    done.finally(() => { busy = false; newPrompt(); input?.focus({ preventScroll: true }); });
  } else {
    newPrompt();
    input?.focus({ preventScroll: true });
  }
}

function sizeOf(id: string): string {
  if (id === 'resume') return '118K';
  const bytes = (workspace.files.find(f => f.id === id)?.lines.join('\n').length ?? 0);
  return bytes > 1024 ? `${(bytes / 1024).toFixed(1)}K` : `${bytes}B`;
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, prefersReducedMotion() ? 0 : ms));

function run(cmd: string): void | Promise<void> {
  if (!cmd) return;
  const [name, ...args] = cmd.split(/\s+/);
  const arg = args.join(' ');
  switch (name) {
    case 'help':
      print(c('t-bold', 'Available commands'));
      [
        ['ls [-la]', 'list files in the workspace'],
        ['cat <file>', 'print a file'],
        ['open <file>', 'open a file in the editor (also: code)'],
        ['git log', 'career history, as commits'],
        ['git status', 'what is going on'],
        ['npm run hire', 'see how we could work together'],
        ['resume', 'open the résumé (resume --download to save it)'],
        ['contact', 'how to reach me'],
        ['socials', 'where to find me online'],
        ['whoami, pwd, date, echo, history, clear', ''],
      ].forEach(([k, v]) => print(`  ${c('t-yellow', k.padEnd(42))}${c('t-dim', v)}`));
      print(c('t-dim', 'Tab completes commands and file names. ↑/↓ walks history. Ctrl+L clears.'));
      return;
    case 'ls': {
      const long = /-\w*l/.test(arg);
      const color = (n: string) => (n.endsWith('.pdf') ? c('t-red', n) : n.toLowerCase().startsWith('readme') ? c('t-yellow', n) : n);
      if (!long) { print(explorerFiles.map(f => color(f.name)).join('  ')); return; }
      print(`total ${explorerFiles.length}`);
      if (/-\w*a/.test(arg)) {
        print(`drwxr-xr-x  10 ${HOST}  staff   320B Dec  6 09:00 ${c('t-blue t-bold', '.')}`);
        print(`drwxr-xr-x   5 ${HOST}  staff   160B Dec  6 09:00 ${c('t-blue t-bold', '..')}`);
      }
      explorerFiles.forEach(f => print(`-rw-r--r--   1 ${HOST}  staff  ${sizeOf(f.id).padStart(5)} Dec  6 09:00 ${color(f.name)}`));
      return;
    }
    case 'cat': {
      if (!arg) { print('usage: cat <file>'); return; }
      const f = fileByName(arg);
      if (!f) { print(`cat: ${escapeHtml(arg)}: No such file or directory`); return; }
      if (f.id === 'resume') { print(`cat: ${f.name}: binary file — try ${c('t-yellow', 'open resume.pdf')}`); return; }
      workspace.files.find(x => x.id === f.id)?.lines.forEach(l => print(escapeHtml(l)));
      return;
    }
    case 'open':
    case 'code': {
      if (arg === '.' || !arg) { showView('explorer'); print(c('t-dim', 'Revealed the explorer.')); return; }
      const f = fileByName(arg);
      if (!f) { print(`${name}: ${escapeHtml(arg)}: No such file or directory`); return; }
      openEditor(f.id);
      print(c('t-dim', `Opened ${f.name}`));
      return;
    }
    case 'cd':
      if (!arg || arg === '~' || arg === '.' || arg === '~/0xdps') return;
      print(`cd: ${fileByName(arg) ? 'not a directory' : 'no such file or directory'}: ${escapeHtml(arg)}`);
      return;
    case 'pwd': print(`/Users/${HOST}/0xdps`); return;
    case 'whoami': print('devendra — Engineering Manager · System Architect'); return;
    case 'echo': print(escapeHtml(arg)); return;
    case 'date': print(new Date().toString()); return;
    case 'clear': clear(); return;
    case 'history': history.forEach((h, i) => print(`${String(i + 1).padStart(5)}  ${escapeHtml(h)}`)); return;
    case 'exit': killTerminal(); return;
    case 'git':
      if (args[0] === 'log') {
        const oneline = args.includes('--oneline');
        workspace.career.forEach((m, i) => {
          const head = i === 0 ? ` ${c('t-yellow', '(')}${c('t-cyan t-bold', 'HEAD -&gt; ')}${c('t-green t-bold', 'trunk')}${c('t-yellow', ')')}` : '';
          if (oneline) { print(`${c('t-yellow', m.hash)}${head} ${link(m.href, m.message)}`); return; }
          print(`${c('t-yellow', `commit ${m.hash}`)}${head}`);
          print(`Author: Devendra Pratap Singh`);
          print(`Date:   ${m.date}`);
          print();
          print(`    ${link(m.href, m.message)}`);
          print();
        });
        return;
      }
      if (args[0] === 'status') {
        print('On branch trunk');
        print("Your branch is up to date with 'origin/trunk'.");
        print();
        print('nothing to commit, working tree clean');
        return;
      }
      if (args[0] === 'remote' || args[0] === 'clone') { print(link(LINKS.repo)); return; }
      print(args[0] ? `git: '${escapeHtml(args[0])}' is not a git command. Try ${c('t-yellow', 'git log')} or ${c('t-yellow', 'git status')}.` : 'usage: git log | git status');
      return;
    case 'resume':
      if (args.includes('--download') || args.includes('-d')) { download(RESUME_PDF); print(c('t-dim', 'Downloading resume.pdf…')); return; }
      openEditor('resume');
      print(c('t-dim', `Opened ${editorName('resume')}. Use ${c('t-yellow', 'resume --download')} to save it.`));
      return;
    case 'contact':
    case 'email':
      print(`Email     ${link(`mailto:${LINKS.email}`, LINKS.email)}`);
      print(`Book      ${link(LINKS.topmate)}`);
      print(`LinkedIn  ${link(LINKS.linkedin)}`);
      return;
    case 'socials':
      ([['GitHub', LINKS.github], ['LinkedIn', LINKS.linkedin], ['X', LINKS.twitter], ['Medium', LINKS.medium], ['Topmate', LINKS.topmate]] as const)
        .forEach(([k, v]) => print(`${k.padEnd(10)}${link(v)}`));
      return;
    case 'npm':
      if (args[0] === 'run' && args[1] === 'hire') return hire();
      if (args[0] === 'run' && !args[1]) {
        print('Scripts available in 0xdps via `npm run-script`:');
        print('  hire');
        print(c('t-dim', '    open-to-conversations --mentorship --system-design --mock-interviews'));
        return;
      }
      print(`npm ${c('t-red', 'ERR!')} Missing script: "${escapeHtml(args.slice(1).join(' ') || args[0] || '')}". Try ${c('t-yellow', 'npm run hire')}.`);
      return;
    case 'sudo':
      print(`${HOST} is not in the sudoers file. This incident will be reported.`);
      print(c('t-dim', `(Ask nicely instead: ${c('t-yellow', 'npm run hire')})`));
      return;
    case 'vim':
    case 'vi':
    case 'nano':
      print(`${name}: read-only workspace. Try ${c('t-yellow', `open ${escapeHtml(arg || 'README.md')}`)}.`);
      return;
    default:
      print(`zsh: command not found: ${escapeHtml(name)}`);
  }
}

async function hire() {
  print();
  print(`&gt; 0xdps@10.0.0 hire`);
  print(`&gt; open-to-conversations --mentorship --system-design --mock-interviews`);
  print();
  const steps = [
    'Resolving 10+ years of backend experience',
    'Linking distributed systems, cloud migrations, game backends',
    'Compiling Paytm · Spinny · Fancraze · Zynga · BookMyShow',
    'Optimizing for impact',
  ];
  for (const s of steps) {
    await sleep(380);
    print(`${c('t-green', '✔')} ${s}`);
  }
  await sleep(380);
  print();
  print(c('t-bold', 'Ready. Ways to get started:'));
  print(`  ${c('t-cyan', '›')} Book a session   ${link(LINKS.topmate)}`);
  print(`  ${c('t-cyan', '›')} Email            ${link(`mailto:${LINKS.email}`, LINKS.email)}`);
  print(`  ${c('t-cyan', '›')} Services         ${link('/services', 'services.md')}`);
  print(`  ${c('t-cyan', '›')} Résumé           ${link('/resume', 'resume.pdf')}`);
  print();
}

export function initTerminal() {
  root = document.getElementById('terminal')!;
  // Click anywhere in the terminal to focus the prompt (unless selecting text).
  root.addEventListener('mouseup', (e) => {
    if ((e.target as Element).closest('a')) return;
    if (!getSelection()?.toString()) input?.focus({ preventScroll: true });
  });
}
