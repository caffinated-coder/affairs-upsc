import type { DigestSource } from "./pib/types";

const KEY = "affairs.highlights.v1";

/** Map of `source:prid` → array of highlighted paragraph texts (exact match) */
type Store = Record<string, string[]>;

function empty(): Store {
  return {};
}

function load(): Store {
  if (typeof window === "undefined") return empty();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as Store;
    return parsed && typeof parsed === "object" ? parsed : empty();
  } catch {
    return empty();
  }
}

function save(store: Store) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(store));
  } catch {}
}

function idKey(source: DigestSource, prid: string) {
  return `${source}:${prid}`;
}

export function getHighlights(source: DigestSource, prid: string): string[] {
  return load()[idKey(source, prid)] ?? [];
}

export function isHighlighted(source: DigestSource, prid: string, text: string): boolean {
  return getHighlights(source, prid).includes(text);
}

export function toggleHighlight(source: DigestSource, prid: string, text: string): boolean {
  const store = load();
  const key = idKey(source, prid);
  const list = store[key] ?? [];
  const idx = list.indexOf(text);
  if (idx >= 0) {
    list.splice(idx, 1);
    if (list.length === 0) delete store[key];
    else store[key] = list;
    save(store);
    return false;
  }
  store[key] = [...list, text];
  save(store);
  return true;
}

export function clearHighlights(source: DigestSource, prid: string) {
  const store = load();
  delete store[idKey(source, prid)];
  save(store);
}
