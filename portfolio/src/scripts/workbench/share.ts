// Copy / share links, with a toast.
import { notify } from './notify';

const isTouch = () => window.matchMedia('(hover: none)').matches;

/** Touch devices get the native share sheet; elsewhere the URL is copied. */
export async function shareOrCopy(url: string, title: string) {
  if (isTouch() && navigator.share) {
    try {
      await navigator.share({ title, url });
      return;
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return;
      // Otherwise fall back to the clipboard.
    }
  }
  await copyText(url, 'Link copied to clipboard');
}

export async function copyText(text: string, message = 'Copied to clipboard') {
  try {
    await navigator.clipboard.writeText(text);
    notify(message, { icon: 'check', timeout: 2500 });
  } catch {
    notify(`Couldn't copy automatically. Here it is: ${text}`, { timeout: 8000 });
  }
}

export function download(href: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = '';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export const absoluteUrl = (path: string) => new URL(path, location.origin).href;
