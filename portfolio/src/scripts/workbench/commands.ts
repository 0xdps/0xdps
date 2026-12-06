// Command registry: the command palette, keyboard shortcuts, menus and
// `data-command` buttons all run commands from here.

export interface Command {
  id: string;
  /** Shown in the palette as "Category: Label". */
  label: string;
  category?: string;
  /** Keybinding label, e.g. "⇧⌘P". */
  keys?: string;
  /** Hidden from the command palette (still runnable). */
  hidden?: boolean;
  run: () => void;
}

const registry = new Map<string, Command>();

export function registerCommands(list: Command[]) {
  for (const c of list) registry.set(c.id, c);
}

export function runCommand(id: string) {
  registry.get(id)?.run();
}

export function paletteCommands(): Command[] {
  return [...registry.values()]
    .filter(c => !c.hidden)
    .sort((a, b) => paletteLabel(a).localeCompare(paletteLabel(b)));
}

export const paletteLabel = (c: Command) => (c.category ? `${c.category}: ${c.label}` : c.label);
