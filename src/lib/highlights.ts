import type { DigestSource } from "./pib/types";

const KEY = "affairs.highlights.v2";
const LEGACY_KEY = "affairs.highlights.v1";

export type Highlight = {
  id: string;
  text: string;
  createdAt: number;
};

/** Map of `source:prid` → highlights */
type Store = Record<string, Highlight[]>;

function empty(): Store {
  return {};
}

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function migrateLegacy(): Store {
  if (typeof window === "undefined") return empty();
  try {
    const raw = window.localStorage.getItem(LEGACY_KEY);
    if (!raw) return empty();
    const old = JSON.parse(raw) as Record<string, string[]>;
    if (!old || typeof old !== "object") return empty();
    const next: Store = {};
    for (const [k, arr] of Object.entries(old)) {
      if (!Array.isArray(arr)) continue;
      next[k] = arr
        .filter((t) => typeof t === "string" && t.trim())
        .map((text) => ({ id: uid(), text: text.trim(), createdAt: Date.now() }));
    }
    window.localStorage.removeItem(LEGACY_KEY);
    return next;
  } catch {
    return empty();
  }
}

function load(): Store {
  if (typeof window === "undefined") return empty();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) {
      const migrated = migrateLegacy();
      if (Object.keys(migrated).length) save(migrated);
      return migrated;
    }
    const parsed = JSON.parse(raw) as Store;
    if (!parsed || typeof parsed !== "object") return empty();
    // normalize entries
    const out: Store = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (!Array.isArray(v)) continue;
      out[k] = v
        .map((h) => {
          if (typeof h === "string") return { id: uid(), text: h, createdAt: Date.now() };
          if (h && typeof h === "object" && typeof (h as Highlight).text === "string") {
            return {
              id: (h as Highlight).id || uid(),
              text: (h as Highlight).text,
              createdAt: (h as Highlight).createdAt || Date.now(),
            };
          }
          return null;
        })
        .filter(Boolean) as Highlight[];
    }
    return out;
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

export function getHighlights(source: DigestSource, prid: string): Highlight[] {
  return load()[idKey(source, prid)] ?? [];
}

export function addHighlight(source: DigestSource, prid: string, text: string): Highlight | null {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (!trimmed || trimmed.length < 2) return null;
  const store = load();
  const key = idKey(source, prid);
  const list = store[key] ?? [];
  // avoid exact duplicates
  if (list.some((h) => h.text === trimmed)) return null;
  const h: Highlight = { id: uid(), text: trimmed, createdAt: Date.now() };
  store[key] = [...list, h];
  save(store);
  return h;
}

export function removeHighlight(source: DigestSource, prid: string, highlightId: string) {
  const store = load();
  const key = idKey(source, prid);
  const list = store[key] ?? [];
  const next = list.filter((h) => h.id !== highlightId);
  if (next.length === 0) delete store[key];
  else store[key] = next;
  save(store);
}

export function clearHighlights(source: DigestSource, prid: string) {
  const store = load();
  delete store[idKey(source, prid)];
  save(store);
}

/** Render paragraph text with <mark> around known highlight snippets (longest-first). */
export function markText(text: string, highlights: Highlight[]): React.ReactNode[] {
  // kept pure — caller can use a simple split approach
  return [text];
}

export function exportHighlightsMarkdown(
  source: DigestSource,
  prid: string,
  meta: { title: string; ministry: string; postedOn: string; url?: string },
): string {
  const list = getHighlights(source, prid);
  const lines: string[] = [
    `# ${meta.title}`,
    "",
    `**Source:** ${source.toUpperCase()} · ${meta.ministry}`,
    `**Date:** ${meta.postedOn}`,
  ];
  if (meta.url) lines.push(`**Link:** ${meta.url}`);
  lines.push("", `**Highlights (${list.length}):**`, "");
  if (!list.length) {
    lines.push("_No highlights._");
  } else {
    for (const h of list) {
      lines.push(`- ${h.text}`);
    }
  }
  lines.push("", `---`, `_Exported ${new Date().toISOString().slice(0, 10)}_");
  return lines.join("\n");
}

export function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Split a paragraph into segments, marking those that match highlight texts. */
export function segmentWithHighlights(text: string, highlights: Highlight[]): { text: string; marked: boolean }[] {
  if (!highlights.length) return [{ text, marked: false }];
  // longest first to prefer specific matches
  const sorted = [...highlights].sort((a, b) => b.text.length - a.text.length);
  type Seg = { text: string; marked: boolean };
  let segs: Seg[] = [{ text, marked: false }];
  for (const h of sorted) {
    const next: Seg[] = [];
    for (const seg of segs) {
      if (seg.marked || !h.text) {
        next.push(seg);
        continue;
      }
      const parts = seg.text.split(h.text);
      if (parts.length === 1) {
        next.push(seg);
        continue;
      }
      for (let i = 0; i < parts.length; i++) {
        if (parts[i]) next.push({ text: parts[i], marked: false });
        if (i < parts.length - 1) next.push({ text: h.text, marked: true });
      }
    }
    segs = next;
  }
  return segs;
}
