// Workspace data embedded by the server (Workbench.astro): file lines, headings, career.
import type { Milestone } from '../../data/career';

export interface WsHeading {
  depth: number;
  slug: string;
  text: string;
  line: number;
}

export interface WsFile {
  id: string;
  name: string;
  title: string;
  lines: string[];
  headings: WsHeading[];
}

interface WorkspaceData {
  files: WsFile[];
  career: Milestone[];
}

export const workspace: WorkspaceData = JSON.parse(
  document.getElementById('workspace-data')?.textContent || '{"files":[],"career":[]}',
);

export const wsFile = (id: string | null) => workspace.files.find(f => f.id === id);

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const isMobile = () => window.matchMedia('(max-width: 700px)').matches;
export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** True for plain left-clicks; modified clicks (new tab, etc.) are left to the browser. */
export const isPlainClick = (e: MouseEvent) =>
  e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

export const store = {
  get(key: string): string | null {
    try { return localStorage.getItem(`0xdps.${key}`); } catch { return null; }
  },
  set(key: string, value: string) {
    try { localStorage.setItem(`0xdps.${key}`, value); } catch { /* private mode */ }
  },
};
