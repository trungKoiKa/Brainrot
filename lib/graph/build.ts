// Dựng dữ liệu graph Brain (SPEC.md mục 5.7, 13.1). Hàm thuần, không gọi database → test được.
import type { GraphData, GraphLink, GraphNode } from "./types";
import type { Goal } from "@/lib/goals";
import { isHabitActive } from "@/lib/habits";
import { buildIndex, nameMap } from "@/lib/links/item";
import { mentionsIn } from "@/lib/links/mentions";
import { itemRef, parseRef, type ItemRef } from "@/lib/links/types";
import { monthOf, periodOf } from "@/lib/period";
import type { Habit, Knowledge, Task } from "@/lib/types";

export const fieldNodeId = (name: string) => `field:${name}`;
export const projectNodeId = (name: string) => `project:${name}`;

/** Node của việc / ghi chú / mục tiêu / thói quen dùng thẳng id; dự án và lĩnh vực dùng `project:<tên>`, `field:<tên>`. */
function nodeIdOf(ref: ItemRef): string | null {
  const p = parseRef(ref);
  if (!p) return null;
  return p.kind === "project" || p.kind === "field" ? ref : p.id;
}

const label = (s: string) => s.trim() || "(Chưa đặt tên)";

/**
 * Node: Lĩnh vực (có ghi chú), Dự án (có việc chưa xong), mọi ghi chú, việc chưa xong, mục tiêu của các kỳ chưa kết thúc,
 * thói quen đang theo dõi có mục tiêu gắn. Link: xem `GraphLink.kind`; mỗi cặp node tối đa một link.
 * `fields` / `projects` là danh sách theo thứ tự của người dùng: quyết định màu (4 mục đầu có màu, còn lại xám).
 */
export function buildGraph({
  notes,
  tasks,
  goals = [],
  habits = [],
  fields,
  projects,
  today,
}: {
  notes: readonly Knowledge[];
  tasks: readonly Task[];
  goals?: readonly Goal[];
  habits?: readonly Habit[];
  fields: readonly string[];
  projects: readonly string[];
  today: string;
}): GraphData {
  const openTasks = tasks.filter((t) => t.status !== "Xong");
  const liveGoals = goals.filter((g) => g.title.trim() && periodOf(g.level, g.start).end >= today);
  const usedHabits = new Set(liveGoals.map((g) => g.habitId));
  const liveHabits = habits.filter((h) => usedHabits.has(h.id) && isHabitActive(h, monthOf(today)));
  const usedFields = new Set(notes.map((n) => n.field));
  const usedProjects = new Set(openTasks.map((t) => t.project));

  const nodes: GraphNode[] = [
    ...fields.filter((f) => usedFields.has(f)).map((f): GraphNode => ({ id: fieldNodeId(f), kind: "field", label: f, ref: itemRef("field", f), field: f })),
    ...projects.filter((p) => usedProjects.has(p)).map((p): GraphNode => ({ id: projectNodeId(p), kind: "project", label: p, ref: itemRef("project", p), project: p })),
    ...liveGoals.map((g): GraphNode => ({ id: g.id, kind: "goal", label: label(g.title), ref: itemRef("goal", g.id) })),
    ...liveHabits.map((h): GraphNode => ({ id: h.id, kind: "habit", label: label(h.name), ref: itemRef("habit", h.id) })),
    ...notes.map((n): GraphNode => ({ id: n.id, kind: "note", label: label(n.title), ref: itemRef("note", n.id), field: n.field })),
    ...openTasks.map((t): GraphNode => ({ id: t.id, kind: "task", label: label(t.title), ref: itemRef("task", t.id), project: t.project })),
  ];
  const known = new Set(nodes.map((n) => n.id));

  const links: GraphLink[] = [];
  const seen = new Set<string>();
  const add = (source: string, target: string | null | undefined, kind: GraphLink["kind"]) => {
    if (!target || source === target || !known.has(source) || !known.has(target)) return;
    const pair = source < target ? `${source}|${target}` : `${target}|${source}`;
    if (seen.has(pair)) return;
    seen.add(pair);
    links.push({ source, target, kind });
  };

  for (const n of notes) if (n.field) add(n.id, fieldNodeId(n.field), "belongs");
  for (const t of openTasks) if (t.project) add(t.id, projectNodeId(t.project), "belongs");
  for (const t of openTasks) for (const g of t.goalIds) add(t.id, g, "belongs");
  for (const g of liveGoals) {
    add(g.id, g.parentId, "belongs");
    add(g.id, g.habitId, "belongs");
  }
  // "liên quan tới" lưu hai chiều (A có B thì B có A) → `seen` chỉ giữ một link mỗi cặp
  for (const n of notes) for (const r of n.related) add(n.id, r, "mention");

  const texts = [...notes.map((n) => [n.id, n.summary] as const), ...openTasks.map((t) => [t.id, t.note] as const)].filter(([, text]) => text.includes("[["));
  if (texts.length) {
    const names = nameMap(buildIndex({ tasks: [...tasks], goals: [...goals], notes: [...notes], habits: [...habits], projects: [...projects], fields: [...fields] }));
    for (const [id, text] of texts) {
      for (const key of mentionsIn(text)) {
        const ref = names.get(key);
        if (ref) add(id, nodeIdOf(ref), "mention");
      }
    }
  }

  return { nodes, links, fields: [...fields], projects: [...projects] };
}
