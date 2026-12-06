// Context menus (right-click, "…" buttons, account/manage), VS Code style.

export interface MenuItem {
  label?: string;
  keys?: string;
  run?: () => void;
  disabled?: boolean;
  separator?: boolean;
  header?: string;
}

let current: { el: HTMLElement; restoreFocus: HTMLElement | null } | null = null;

export function closeMenu() {
  if (!current) return;
  const { el, restoreFocus } = current;
  current = null;
  el.remove();
  document.removeEventListener('mousedown', onOutside, true);
  window.removeEventListener('blur', closeMenu);
  window.removeEventListener('resize', closeMenu);
  restoreFocus?.focus({ preventScroll: true });
}

function onOutside(e: Event) {
  if (current && !current.el.contains(e.target as Node)) closeMenu();
}

/** Show a menu at (x, y), or anchored below `anchor` when given. */
export function showMenu(items: MenuItem[], x: number, y: number, anchor?: HTMLElement) {
  closeMenu();
  const el = document.createElement('div');
  el.className = 'context-menu';
  el.setAttribute('role', 'menu');

  const buttons: HTMLButtonElement[] = [];
  for (const item of items) {
    if (item.separator) {
      el.insertAdjacentHTML('beforeend', '<div class="menu-separator" role="separator"></div>');
    } else if (item.header) {
      const h = document.createElement('div');
      h.className = 'menu-header';
      h.textContent = item.header;
      el.appendChild(h);
    } else {
      const b = document.createElement('button');
      b.className = 'menu-item';
      b.setAttribute('role', 'menuitem');
      b.disabled = !!item.disabled;
      b.innerHTML = `<span class="menu-label"></span>${item.keys ? `<span class="menu-keys">${item.keys}</span>` : ''}`;
      b.querySelector('.menu-label')!.textContent = item.label ?? '';
      b.addEventListener('click', () => { closeMenu(); item.run?.(); });
      b.addEventListener('mouseenter', () => focusAt(buttons.indexOf(b)));
      el.appendChild(b);
      if (!item.disabled) buttons.push(b);
    }
  }

  let focused = -1;
  const focusAt = (i: number) => {
    buttons[focused]?.classList.remove('is-focused');
    focused = (i + buttons.length) % buttons.length;
    buttons[focused]?.classList.add('is-focused');
    buttons[focused]?.focus({ preventScroll: true });
  };

  el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); focusAt(focused + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusAt(focused - 1); }
    else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); closeMenu(); }
    else if (e.key === 'Home') { e.preventDefault(); focusAt(0); }
    else if (e.key === 'End') { e.preventDefault(); focusAt(buttons.length - 1); }
  });

  document.getElementById('workbench')!.appendChild(el);

  // Position: anchored below a button, or at the pointer; kept inside the viewport.
  const r = anchor?.getBoundingClientRect();
  let left = r ? r.left : x;
  let top = r ? r.bottom + 2 : y;
  const { width, height } = el.getBoundingClientRect();
  if (r && anchor?.closest('.activitybar')) { left = r.right + 2; top = r.top; }
  if (left + width > innerWidth - 4) left = Math.max(4, (r ? r.right : x) - width);
  if (top + height > innerHeight - 4) top = Math.max(4, (r ? r.top : y) - height);
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;

  current = { el, restoreFocus: document.activeElement as HTMLElement | null };
  setTimeout(() => {
    document.addEventListener('mousedown', onOutside, true);
    window.addEventListener('blur', closeMenu);
    window.addEventListener('resize', closeMenu);
  });
  if (anchor || buttons.length) {
    el.tabIndex = -1;
    el.focus({ preventScroll: true });
  }
}
