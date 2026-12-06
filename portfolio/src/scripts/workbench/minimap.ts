// Minimap for the source view: each token drawn as a thin bar in its syntax
// colour, with a slider for the visible area. Drag or click it to scroll.

const ROW_H = 2;          // minimap pixels per editor row
const CHAR_W = 1;         // minimap pixels per character
const PAD_X = 6;

interface Minimap {
  redraw(): void;
  sync(): void;
}

const maps = new WeakMap<HTMLElement, Minimap>();

export function minimapFor(view: HTMLElement): Minimap | null {
  const existing = maps.get(view);
  if (existing) return existing;
  const root = view.querySelector<HTMLElement>('.minimap');
  const scroller = view.querySelector<HTMLElement>('.source-scroll');
  const canvas = root?.querySelector('canvas');
  const slider = root?.querySelector<HTMLElement>('.minimap-slider');
  if (!root || !scroller || !canvas || !slider) return null;

  let scale = 0;          // minimap px per editor px
  let contentH = 0;       // full minimap height (px)
  let offset = 0;         // how far the minimap itself is scrolled

  const lineHeight = () => parseFloat(getComputedStyle(scroller.querySelector('pre') ?? scroller).lineHeight) || 19;

  function redraw() {
    if (!root!.offsetWidth) return; // hidden
    const lh = lineHeight();
    scale = ROW_H / lh;
    contentH = Math.ceil(scroller!.scrollHeight * scale);
    const dpr = window.devicePixelRatio || 1;
    const w = root!.clientWidth;
    const h = root!.clientHeight;
    canvas!.width = Math.round(w * dpr);
    canvas!.height = Math.round(h * dpr);
    canvas!.style.width = `${w}px`;
    canvas!.style.height = `${h}px`;
    sync();
  }

  function paint() {
    const ctx = canvas!.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvas!.width, canvas!.height);
    ctx.globalAlpha = 0.75;
    const h = root!.clientHeight;
    const scrollerTop = scroller!.querySelector('pre')?.offsetTop ?? 0;
    for (const line of scroller!.querySelectorAll<HTMLElement>('.line')) {
      const y = Math.round((line.offsetTop - scrollerTop) * scale) - offset;
      if (y < -ROW_H) continue;
      if (y > h) break;
      let x = PAD_X;
      for (const tok of line.children as HTMLCollectionOf<HTMLElement>) {
        const text = tok.textContent ?? '';
        ctx.fillStyle = tok.style.color || '#d4d4d4';
        // Draw runs of non-space characters as one bar.
        let i = 0;
        while (i < text.length) {
          if (text[i] === ' ' || text[i] === '\t') { x += CHAR_W; i++; continue; }
          let j = i;
          while (j < text.length && text[j] !== ' ' && text[j] !== '\t') j++;
          ctx.fillRect(x, y, (j - i) * CHAR_W, ROW_H - 0.5);
          x += (j - i) * CHAR_W;
          i = j;
        }
        if (x > root!.clientWidth) break;
      }
    }
  }

  /** Position the slider (and scroll the minimap when it's taller than the view). */
  function sync() {
    if (!scale) return;
    const h = root!.clientHeight;
    const max = scroller!.scrollHeight - scroller!.clientHeight;
    const ratio = max > 0 ? scroller!.scrollTop / max : 0;
    const prev = offset;
    offset = contentH > h ? Math.round(ratio * (contentH - h)) : 0;
    slider!.style.top = `${scroller!.scrollTop * scale - offset}px`;
    slider!.style.height = `${Math.max(scroller!.clientHeight * scale, 8)}px`;
    if (prev !== offset || !painted) { paint(); painted = true; }
  }
  let painted = false;

  // Click / drag to scroll.
  root.addEventListener('pointerdown', (down) => {
    if (down.button !== 0) return;
    down.preventDefault();
    const top = root.getBoundingClientRect().top;
    const onSlider = down.target === slider;
    const grab = onSlider ? down.clientY - slider.getBoundingClientRect().top : (scroller.clientHeight * scale) / 2;
    const scrollTo = (clientY: number) => {
      const y = clientY - top - grab + offset;
      scroller.scrollTop = y / scale;
    };
    if (!onSlider) scrollTo(down.clientY);
    root.setPointerCapture(down.pointerId);
    root.classList.add('is-dragging');
    const move = (e: PointerEvent) => scrollTo(e.clientY);
    const up = () => {
      root.classList.remove('is-dragging');
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerup', up);
    };
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerup', up);
  });

  scroller.addEventListener('scroll', sync, { passive: true });
  new ResizeObserver(() => { painted = false; redraw(); }).observe(scroller);
  document.fonts?.ready.then(() => { painted = false; redraw(); });

  const map = { redraw: () => { painted = false; redraw(); }, sync };
  maps.set(view, map);
  return map;
}
