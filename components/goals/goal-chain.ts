// Cây mục tiêu năm → quý → tháng → tuần (SPEC.md mục 13.2), chỉ gồm liên kết thật. Vẽ ở `goal-path.tsx`.

import type { Goal } from "@/lib/goals";
import { LEVEL_LABEL, periodOf, type Level } from "@/lib/period";

export type PathNode = { goal: Goal; children: PathNode[] };

/** Tên kỳ ngắn: "2026", "Quý 4", "Tháng 12", "Tuần 51". */
export function periodName(level: Level, start: string): string {
  const { key } = periodOf(level, start);
  if (level === "year") return key;
  return `${LEVEL_LABEL[level]} ${Number(level === "quarter" ? key.slice(6) : level === "month" ? key.slice(5) : key.slice(6))}`;
}

/** Cây gồm các mục tiêu của kỳ đang xem, mọi cha và mọi con cháu của chúng; mục tiêu không nối với gì thì bỏ. */
export function goalPath(all: readonly Goal[], shown: readonly Goal[]): PathNode[] {
  const byId = new Map(all.filter((g) => g.title.trim()).map((g) => [g.id, g]));
  const kids = new Map<string, Goal[]>();
  for (const g of byId.values()) if (g.parentId && byId.has(g.parentId)) kids.set(g.parentId, [...(kids.get(g.parentId) ?? []), g]);
  const keep = new Set<string>();
  const down = (g: Goal) => {
    if (keep.has(g.id)) return;
    keep.add(g.id);
    kids.get(g.id)?.forEach(down);
  };
  for (const g of shown) {
    if (!byId.has(g.id)) continue;
    down(g);
    for (let p = g.parentId ? byId.get(g.parentId) : undefined; p && !keep.has(p.id); p = p.parentId ? byId.get(p.parentId) : undefined) keep.add(p.id);
  }
  const build = (g: Goal): PathNode => ({
    goal: g,
    children: (kids.get(g.id) ?? [])
      .filter((c) => keep.has(c.id))
      .sort((a, b) => a.start.localeCompare(b.start))
      .map(build),
  });
  return [...keep]
    .map((id) => byId.get(id)!)
    .filter((g) => !g.parentId || !keep.has(g.parentId))
    .map(build)
    .filter((n) => n.children.length > 0);
}
