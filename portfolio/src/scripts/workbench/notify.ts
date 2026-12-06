// Toast notifications, bottom-right, like VS Code's.
import { codicon } from '../../icons/icon';

interface NotifyAction {
  label: string;
  run: () => void;
}

interface NotifyOptions {
  icon?: 'info' | 'check';
  actions?: NotifyAction[];
  /** Auto-dismiss after ms (0 = stay until closed). */
  timeout?: number;
  /** Message is trusted HTML (default: plain text). */
  html?: boolean;
}

export function notify(message: string, { icon = 'info', actions = [], timeout = 4500, html = false }: NotifyOptions = {}) {
  const root = document.getElementById('notifications');
  if (!root) return;

  const el = document.createElement('div');
  el.className = 'notification';
  el.setAttribute('role', 'status');
  el.innerHTML = `${codicon(icon)}<div class="notification-message"></div><div class="notification-actions"></div>`;
  const msg = el.querySelector<HTMLElement>('.notification-message')!;
  if (html) msg.innerHTML = message; else msg.textContent = message;

  const bar = el.querySelector<HTMLElement>('.notification-actions')!;
  const close = () => el.remove();
  for (const a of actions) {
    const b = document.createElement('button');
    b.className = 'button';
    b.textContent = a.label;
    b.addEventListener('click', () => { a.run(); close(); });
    bar.appendChild(b);
  }
  const x = document.createElement('button');
  x.className = 'action';
  x.title = 'Clear Notification';
  x.setAttribute('aria-label', 'Clear notification');
  x.innerHTML = codicon('close');
  x.addEventListener('click', close);
  bar.appendChild(x);

  // Keep at most three on screen.
  while (root.children.length >= 3) root.firstElementChild?.remove();
  root.appendChild(el);

  if (timeout) {
    let timer = window.setTimeout(close, timeout);
    el.addEventListener('mouseenter', () => clearTimeout(timer));
    el.addEventListener('mouseleave', () => { timer = window.setTimeout(close, 2000); });
  }
}
