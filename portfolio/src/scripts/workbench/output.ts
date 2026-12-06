// The Output panel: a small log of what the workbench did.
import { escapeHtml } from './data';

const MAX_LINES = 200;

export function log(message: string, level: 'info' | 'trace' = 'info') {
  const view = document.getElementById('output-view');
  if (!view) return;
  const d = new Date();
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  const ts = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
  const line = document.createElement('div');
  line.className = 'output-line';
  line.innerHTML = `<span class="ts">${ts}</span> [<span class="lvl">${level}</span>] ${escapeHtml(message)}`;
  const atBottom = view.scrollTop + view.clientHeight >= view.scrollHeight - 4;
  view.appendChild(line);
  while (view.childElementCount > MAX_LINES) view.firstElementChild?.remove();
  if (atBottom) view.scrollTop = view.scrollHeight;
}
