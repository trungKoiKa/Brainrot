// Một mục và mọi thứ nối tới nó (SPEC.md mục 13.1). Hàm thuần: dữ liệu do lib/db/links.ts tải sẵn cho một người dùng.
import { addDays, daysBetween, formatDay, toVNDate, weekdayShort } from "@/lib/date";
import { goalChain, isGoalDone, parentOptions, type Goal } from "@/lib/goals";
import { doneHabits, streaks } from "@/lib/habits";
import { noteDay, sortNotes } from "@/lib/knowledge";
import { goalsHref, monthLabel, monthOf, periodLabel, periodOf } from "@/lib/period";
import type { Reflection } from "@/lib/reflections";
import type { DailyLog, Habit, Knowledge, Task } from "@/lib/types";
import { mentionKey, mentionsIn } from "./mentions";
import { itemRef, parseRef, type IndexItem, type ItemFact, type ItemRef, type ItemSection, type ItemText, type LinkRow, type RealKind } from "./types";

export type LinkData = {
  tasks: Task[];
  /** Đã gắn `autoDone` (lib/db/links.ts) */
  goals: Goal[];
  notes: Knowledge[];
  habits: Habit[];
  projects: string[];
  fields: string[];
  logs: DailyLog[];
  reflections: Reflection[];
  /** YYYY-MM-DD theo giờ Việt Nam */
  today: string;
};

export type ItemDetail = {
  ref: ItemRef;
  kind: RealKind;
  title: string;
  /** Cha gần nhất trước (việc: mục tiêu của nó rồi các cha) */
  chain: LinkRow[];
  facts: ItemFact[];
  texts: ItemText[];
  /** Chỉ mục có dữ liệu */
  sections: ItemSection[];
  /** Mở mục này ở trang của nó */
  pageHref: string;
  task?: Task;
  note?: Knowledge;
  goal?: Goal;
  habit?: Habit;
  log?: DailyLog | null;
  day?: string;
  /** Thói quen: các ngày đã làm trong 28 ngày qua */
  habitDays?: string[];
  options: {
    projects: string[];
    fields: string[];
    goals: { id: string; label: string }[];
    parents: { id: string; title: string }[];
    notes: { id: string; title: string }[];
    tasks: { id: string; title: string }[];
  };
};

/** Số dòng tối đa: liên kết trực tiếp / suy ra / được nhắc */
const MAX_DIRECT = 50;
const MAX_DERIVED = 8;
const MAX_BACKLINKS = 30;
const SNIPPET = 140;
export const HABIT_DAYS = 28;

const isDone = (t: Task) => t.status === "Xong";
const named = (title: string) => title.trim() || "(Chưa đặt tên)";
/** "Tuần 52", "Tháng 12/2026" */
const shortPeriod = (g: Pick<Goal, "level" | "start">) => periodLabel(periodOf(g.level, g.start)).split(" · ")[0];

// ---------- Dòng liên kết ----------

const taskRow = (t: Task): LinkRow => ({ ref: itemRef("task", t.id), kind: "task", title: named(t.title), ...(t.project && { hint: t.project }), done: isDone(t) });
const goalRow = (g: Goal): LinkRow => ({ ref: itemRef("goal", g.id), kind: "goal", title: named(g.title), hint: shortPeriod(g), done: isGoalDone(g) });
const noteRow = (n: Knowledge): LinkRow => ({ ref: itemRef("note", n.id), kind: "note", title: named(n.title), ...(n.field && { hint: n.field }) });
const habitRow = (h: Habit): LinkRow => ({ ref: itemRef("habit", h.id), kind: "habit", title: named(h.name) });
const projectRow = (name: string): LinkRow => ({ ref: itemRef("project", name), kind: "project", title: name });
const fieldRow = (name: string): LinkRow => ({ ref: itemRef("field", name), kind: "field", title: name });
const dayTitle = (day: string) => `${weekdayShort(day)} ${formatDay(day)}`;
const dayRow = (day: string): LinkRow => ({ ref: itemRef("day", day), kind: "day", title: dayTitle(day) });

const newestDone = (a: Task, b: Task) => (b.doneOn ?? "").localeCompare(a.doneOn ?? "") || b.createdTime.localeCompare(a.createdTime);
const openFirst = (a: Task, b: Task) => Number(isDone(a)) - Number(isDone(b));

// ---------- Danh sách mọi mục ----------

/**
 * Mọi mục có tên, xếp theo thứ tự ưu tiên khi trùng tên (SPEC.md mục 13.1): ghi chú, mục tiêu (kỳ mới nhất trước), việc
 * chưa xong, việc đã xong, thói quen, dự án, lĩnh vực.
 */
export function buildIndex(d: Omit<LinkData, "logs" | "reflections" | "today">): IndexItem[] {
  return [
    ...sortNotes(d.notes).map(noteRow),
    ...[...d.goals].sort((a, b) => b.start.localeCompare(a.start)).map(goalRow),
    ...d.tasks.filter((t) => !isDone(t)).map(taskRow),
    ...d.tasks.filter(isDone).sort(newestDone).map(taskRow),
    ...d.habits.map(habitRow),
    ...d.projects.map(projectRow),
    ...d.fields.map(fieldRow),
  ];
}

/** Tên đã chuẩn hoá → địa chỉ mục (mục đứng trước trong `index` thắng). */
export function nameMap(index: readonly IndexItem[]): Map<string, ItemRef> {
  const map = new Map<string, ItemRef>();
  for (const it of index) {
    const key = mentionKey(it.title);
    if (key && !map.has(key)) map.set(key, it.ref);
  }
  return map;
}

// ---------- Được nhắc trong ----------

/** Dòng chữ có nhắc `[[tên]]`, bỏ ngoặc, cắt ngắn quanh chỗ nhắc. */
function snippetOf(text: string, isHit: (key: string) => boolean): string | null {
  const line = text.split("\n").find((l) => mentionsIn(l).some(isHit));
  if (line === undefined) return null;
  const hit = [...line.matchAll(/\[\[([^[\]\n]{1,300})\]\]/g)].find((m) => isHit(mentionKey(m[1])));
  const plain = (s: string) => s.replace(/\[\[([^[\]\n]{1,300})\]\]/g, "$1");
  const clean = plain(line).trim();
  if (clean.length <= SNIPPET) return clean;
  const at = plain(line.slice(0, hit?.index ?? 0)).trimStart().length;
  const from = Math.max(0, Math.min(at - 40, clean.length - SNIPPET));
  return `${from > 0 ? "…" : ""}${clean.slice(from, from + SNIPPET).trim()}${from + SNIPPET < clean.length ? "…" : ""}`;
}

/** Mọi chỗ nhắc tới `ref` bằng `[[tên]]`, mới nhất trước; không tính chính mục đó. */
function backlinks(d: LinkData, names: Map<string, ItemRef>, ref: ItemRef): LinkRow[] {
  const isHit = (key: string) => names.get(key) === ref;
  const found: { row: LinkRow; at: string }[] = [];
  const check = (texts: string[], at: string, row: () => LinkRow) => {
    for (const text of texts) {
      if (!text.includes("[[")) continue;
      const snippet = snippetOf(text, isHit);
      if (snippet === null) continue;
      const r = row();
      if (r.ref !== ref) found.push({ row: { ...r, snippet }, at });
      return; // mỗi mục một dòng
    }
  };
  for (const t of d.tasks) check([t.note], toVNDate(t.createdTime), () => taskRow(t));
  for (const n of d.notes) check([n.summary], noteDay(n), () => noteRow(n));
  for (const l of d.logs) if (l.date) check([l.done, l.dropped, l.learned], l.date, () => ({ ...dayRow(l.date!), hint: "Nhật ký" }));
  for (const r of d.reflections) {
    const p = periodOf(r.level, r.start);
    check([r.wentWell, r.lesson, r.grateful, r.nextFocus], r.start, () => ({ ...dayRow(r.start), title: `Nhìn lại ${periodLabel(p)}`, href: goalsHref(p) }));
  }
  return found.sort((a, b) => b.at.localeCompare(a.at)).map((f) => f.row);
}

// ---------- Chi tiết một mục ----------

const section = (title: string, rows: LinkRow[], max: number): ItemSection[] => (rows.length ? [{ title, rows: rows.slice(0, max) }] : []);

function goalOptions(d: LinkData, keep: readonly string[]): ItemDetail["options"]["goals"] {
  const current = new Set([periodOf("month", d.today).start, periodOf("week", d.today).start]);
  return d.goals
    .filter((g) => keep.includes(g.id) || ((g.level === "month" || g.level === "week") && !g.done && g.title.trim() !== "" && current.has(g.start)))
    .map((g) => ({ id: g.id, label: `${named(g.title)} · ${shortPeriod(g)}` }));
}

/**
 * Dựng nội dung ngăn chi tiết của `raw` (`task:<id>`, `name:<tên>`…). Không có mục đó trong dữ liệu của người dùng → null
 * (mục của người khác cũng ra null vì `d` chỉ có dữ liệu của đúng người đang đăng nhập).
 */
export function buildItem(raw: unknown, d: LinkData): ItemDetail | null {
  const names = nameMap(buildIndex(d));
  let parsed = parseRef(raw);
  if (parsed?.kind === "name") parsed = parseRef(names.get(mentionKey(parsed.id)));
  if (!parsed || parsed.kind === "name") return null;
  const { kind, id } = parsed;
  const ref = itemRef(kind, id);

  const base = {
    ref,
    kind,
    chain: [] as LinkRow[],
    facts: [] as ItemFact[],
    texts: [] as ItemText[],
    options: { projects: d.projects, fields: d.fields, goals: [], parents: [], notes: [], tasks: [] } as ItemDetail["options"],
  };
  const mentioned = () => section("Được nhắc trong", backlinks(d, names, ref), MAX_BACKLINKS);
  const text = (label: string, value: string): ItemText[] => (value.trim() ? [{ label, text: value }] : []);
  const dayFact = (label: string, day: string | null, tone?: "danger"): ItemFact[] =>
    day ? [{ label, value: dayTitle(day), ref: itemRef("day", day), ...(tone && { tone }) }] : [];

  switch (kind) {
    case "task": {
      const t = d.tasks.find((x) => x.id === id);
      if (!t) return null;
      const goal = d.goals.find((g) => t.goalIds.includes(g.id));
      const siblings = goal
        ? section("Việc cùng mục tiêu", d.tasks.filter((x) => x.id !== t.id && x.goalIds.includes(goal.id)).sort(openFirst).map(taskRow), MAX_DERIVED)
        : [];
      const late = !isDone(t) && t.deadline !== null && t.deadline < d.today;
      return {
        ...base,
        title: named(t.title),
        chain: goal ? [goal, ...goalChain(d.goals, goal.id)].map(goalRow) : [],
        facts: [
          ...(t.project ? [{ label: "Dự án", value: t.project, ref: itemRef("project", t.project) }] : []),
          ...(t.priority ? [{ label: "Ưu tiên", value: t.priority }] : []),
          ...dayFact("Hạn", t.deadline, late ? "danger" : undefined),
          ...(isDone(t) ? dayFact("Ngày xong", t.doneOn) : dayFact("Ngày làm", t.plannedOn)),
        ],
        texts: text("Ghi chú", t.note),
        sections: [...mentioned(), ...siblings],
        pageHref: t.project ? `/tasks?${new URLSearchParams({ project: t.project })}` : "/tasks",
        task: t,
        options: { ...base.options, goals: goalOptions(d, t.goalIds) },
      };
    }
    case "goal": {
      const g = d.goals.find((x) => x.id === id);
      if (!g) return null;
      const habit = d.habits.find((h) => h.id === g.habitId);
      const pct = g.auto?.find((a) => a.kind === "habit")?.pct ?? null;
      const mine = d.tasks.filter((t) => g.taskIds.includes(t.id));
      const children = d.goals.filter((c) => c.parentId === g.id).sort((a, b) => a.start.localeCompare(b.start));
      return {
        ...base,
        title: named(g.title),
        chain: goalChain(d.goals, g.id).map(goalRow),
        facts: [
          { label: "Kỳ", value: periodLabel(periodOf(g.level, g.start)) },
          { label: "Loại", value: g.type },
          ...(habit
            ? [{ label: "Thói quen", value: `${habit.name}${g.threshold !== null ? `: ${pct ?? 0}% / cần ${g.threshold}%` : ""}`, ref: itemRef("habit", habit.id) }]
            : []),
        ],
        sections: [
          ...section("Mục tiêu nhỏ hơn", children.map(goalRow), MAX_DIRECT),
          ...section("Việc của mục tiêu này", [...mine].sort(openFirst).map(taskRow), MAX_DIRECT),
          ...mentioned(),
        ],
        pageHref: goalsHref(periodOf(g.level, g.start)),
        goal: g,
        options: {
          ...base.options,
          parents: parentOptions(d.goals, g).map((p) => ({ id: p.id, title: p.title })),
          tasks: d.tasks.filter((t) => !isDone(t) && !g.taskIds.includes(t.id)).map((t) => ({ id: t.id, title: named(t.title) })),
        },
      };
    }
    case "note": {
      const n = d.notes.find((x) => x.id === id);
      if (!n) return null;
      const day = noteDay(n);
      const others = sortNotes(d.notes.filter((x) => x.id !== n.id));
      return {
        ...base,
        title: named(n.title),
        facts: [
          ...(n.field ? [{ label: "Lĩnh vực", value: n.field, ref: itemRef("field", n.field) }] : []),
          ...(n.level ? [{ label: "Mức hiểu", value: n.level }] : []),
          ...dayFact("Ngày học", day),
        ],
        texts: text("Tóm tắt", n.summary),
        sections: [
          ...section("Liên quan tới", others.filter((x) => n.related.includes(x.id)).map(noteRow), MAX_DIRECT),
          ...mentioned(),
          ...section("Học cùng ngày", others.filter((x) => noteDay(x) === day && !n.related.includes(x.id)).map(noteRow), MAX_DERIVED),
        ],
        pageHref: n.field ? `/knowledge?${new URLSearchParams({ field: n.field })}` : "/knowledge",
        note: n,
        options: { ...base.options, notes: others.map((x) => ({ id: x.id, title: x.title })) },
      };
    }
    case "habit": {
      const h = d.habits.find((x) => x.id === id);
      if (!h) return null;
      const done = new Set(d.logs.flatMap((l) => (l.date && doneHabits(l).includes(h.name) ? [l.date] : [])));
      const from = addDays(d.today, 1 - HABIT_DAYS);
      const habitDays = [...done].filter((day) => day >= from && day <= d.today).sort();
      const { current, best } = streaks(done, d.today);
      const linked = d.goals.filter((g) => g.habitId === h.id).sort((a, b) => b.start.localeCompare(a.start));
      return {
        ...base,
        title: named(h.name),
        facts: [
          { label: "28 ngày qua", value: `${habitDays.length} lần` },
          ...(current > 1 ? [{ label: "Đang liền", value: `${current} ngày` }] : []),
          ...(best > 1 ? [{ label: "Dài nhất", value: `${best} ngày liền` }] : []),
          { label: "Theo dõi", value: `từ ${monthLabel(monthOf(h.from)).toLowerCase()}${h.to ? ` đến ${monthLabel(monthOf(h.to)).toLowerCase()}` : ""}` },
        ],
        sections: [...section("Giúp cho mục tiêu", linked.map(goalRow), MAX_DIRECT), ...mentioned()],
        pageHref: goalsHref(periodOf("week", d.today)),
        habit: h,
        habitDays,
      };
    }
    case "project": {
      if (!d.projects.includes(id)) return null;
      const mine = d.tasks.filter((t) => t.project === id);
      const open = mine.filter((t) => !isDone(t));
      const done = mine.filter(isDone).sort(newestDone);
      return {
        ...base,
        title: id,
        facts: [{ label: "Việc", value: `${open.length} chưa xong, ${done.length} đã xong` }],
        sections: [
          ...section("Việc chưa xong", open.map(taskRow), MAX_DIRECT),
          ...mentioned(),
          ...section("Vừa xong", done.map(taskRow), MAX_DERIVED),
        ],
        pageHref: `/tasks?${new URLSearchParams({ project: id })}`,
      };
    }
    case "field": {
      if (!d.fields.includes(id)) return null;
      const mine = sortNotes(d.notes.filter((n) => n.field === id));
      return {
        ...base,
        title: id,
        facts: [{ label: "Ghi chú", value: String(mine.length) }],
        sections: [...section("Ghi chú", mine.map((n) => ({ ...noteRow(n), hint: n.level ?? undefined })), MAX_DIRECT), ...mentioned()],
        pageHref: `/knowledge?${new URLSearchParams({ field: id })}`,
      };
    }
    case "day": {
      const log = d.logs.find((l) => l.date === id) ?? null;
      const habitsDone = log ? doneHabits(log) : [];
      const open = d.tasks.filter((t) => !isDone(t));
      const diff = daysBetween(d.today, id);
      return {
        ...base,
        title: dayTitle(id),
        facts: diff === 0 ? [{ label: "Hôm nay", value: "đang diễn ra" }] : [],
        texts: log ? [...text("Xong", log.done), ...text("Chưa xong", log.dropped), ...text("Học được", log.learned)] : [],
        sections: [
          ...section("Việc xong", d.tasks.filter((t) => isDone(t) && t.doneOn === id).map(taskRow), MAX_DIRECT),
          ...section("Việc định làm", open.filter((t) => t.plannedOn === id).map(taskRow), MAX_DIRECT),
          ...section("Hạn trong ngày", open.filter((t) => t.deadline === id && t.plannedOn !== id).map(taskRow), MAX_DIRECT),
          ...section("Ghi chú học ngày này", sortNotes(d.notes.filter((n) => noteDay(n) === id)).map(noteRow), MAX_DIRECT),
          ...section("Thói quen đã làm", d.habits.filter((h) => habitsDone.includes(h.name)).map(habitRow), MAX_DIRECT),
        ],
        pageHref: `/journal?month=${id.slice(0, 7)}#${id}`,
        log,
        day: id,
      };
    }
  }
}
