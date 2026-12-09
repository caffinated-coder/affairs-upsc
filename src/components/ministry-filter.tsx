import { ChevronDown, ChevronRight, PanelLeftClose, PanelLeft, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { ALL_DESK, GROUP_LABEL, GROUP_ORDER, MINISTRIES, deskLabel, isAllDesk, matchMinistryId, sameDesk, type DeskFilter } from "@/lib/pib/ministries";
import type { PibLang } from "@/lib/pib/types";
import { cn } from "@/lib/utils";

type Props = {
  lang: PibLang;
  filter: DeskFilter;
  onChange: (next: DeskFilter) => void;
  listingNames: string[];
  countsByName: Map<string, number>;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
};

export function MinistryFilter({ lang, filter, onChange, countsByName, collapsed, onToggleCollapse }: Props) {
  const [q, setQ] = useState("");
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const total = useMemo(() => [...countsByName.values()].reduce((a, b) => a + b, 0), [countsByName]);
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return MINISTRIES.filter((m) => !needle || m.en.toLowerCase().includes(needle) || m.shortEn.toLowerCase().includes(needle))
      .map((m) => {
        let count = 0;
        for (const [name, n] of countsByName) if (matchMinistryId(name) === m.id) count += n;
        return { m, count };
      })
      .filter((r) => r.count > 0 || needle);
  }, [q, countsByName]);

  if (collapsed) {
    return (
      <aside className="flex flex-col items-center gap-2 rounded-lg bg-surface p-2 shadow-[var(--shadow-border)]">
        <button
          type="button"
          onClick={onToggleCollapse}
          className="flex size-9 items-center justify-center rounded-md text-muted hover:bg-accent-soft hover:text-accent"
          title="Expand desks"
          aria-label="Expand desk filter"
        >
          <PanelLeft className="size-4" />
        </button>
        <button
          type="button"
          className={cn("text-[10px] font-semibold", isAllDesk(filter) ? "text-accent" : "text-muted")}
          onClick={() => onChange(ALL_DESK)}
          title="All desks"
        >
          All
        </button>
      </aside>
    );
  }

  return (
    <aside className="rounded-lg bg-surface p-3 shadow-[var(--shadow-border)]">
      <div className="mb-2 flex items-center justify-between gap-1">
        <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">Desk</p>
        <div className="flex items-center gap-1">
          <button type="button" className={cn("text-xs", isAllDesk(filter) ? "font-semibold text-accent" : "text-muted")} onClick={() => onChange(ALL_DESK)}>
            All · {total}
          </button>
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="flex size-7 items-center justify-center rounded-md text-muted hover:bg-accent-soft hover:text-accent"
              title="Collapse desks"
              aria-label="Collapse desk filter"
            >
              <PanelLeftClose className="size-3.5" />
            </button>
          )}
        </div>
      </div>
      <div className="relative mb-2">
        <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter desks" className="h-9 pl-7 text-sm" />
      </div>
      <div className="max-h-72 overflow-y-auto overscroll-contain text-sm">
        {GROUP_ORDER.map((group) => {
          const gRows = rows.filter((r) => r.m.group === group);
          if (!gRows.length) return null;
          const isOpen = openGroups[group] !== false;
          return (
            <div key={group} className="mb-1">
              <button
                type="button"
                className="flex w-full items-center gap-1 px-1 py-1 text-[10px] tracking-wider text-faint uppercase hover:text-muted"
                onClick={() => setOpenGroups((prev) => ({ ...prev, [group]: !isOpen }))}
              >
                {isOpen ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                {GROUP_LABEL[group].en}
              </button>
              {isOpen &&
                gRows.map(({ m, count }) => {
                  const active = sameDesk(filter, { kind: "id", id: m.id });
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChange({ kind: "id", id: m.id })}
                      className={cn("flex w-full items-center justify-between rounded-sm px-2 py-1 text-left", active ? "bg-accent-soft text-accent" : "hover:bg-accent-soft/50")}
                    >
                      <span className="truncate">{deskLabel(m, lang)}</span>
                      <span className="ml-2 text-xs text-muted tabular-nums">{count}</span>
                    </button>
                  );
                })}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
