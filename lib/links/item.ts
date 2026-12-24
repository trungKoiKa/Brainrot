// Một mục và mọi thứ nối tới nó (SPEC.md mục 13.1). Hàm thuần: dữ liệu do lib/db/links.ts tải sẵn cho một người dùng.
import { addDays, formatDay, toVNDate } from "@/lib/date";
import { goalMark } from "@/lib/goal-mark";
import { CHILD_LEVEL, goalChain, goalHabits, isGoalDone, parentOptions, type Goal } from "@/lib/goals";
import { doneHabits, habitPeriodPct, weeksMet, isPaused, streaks } from "@/lib/habits";
import { learnedLines, weekdayName } from "@/lib/journal";
import { noteDay, sortNotes } from "@/lib/knowledge";
import { LEVELS, LEVEL_LABEL, childPeriods, goalsHref, monthLabel, monthOf, periodLabel, periodOf, shiftMonth, type Level } from "@/lib/period";
import type { Reflection } from "@/lib/reflections";
import type { DailyLog, Habit, Knowledge, Task } from "@/lib/types";
import { mentionKey, mentionsIn } from "./mentions";
import { KIND_LABEL, itemRef, parseRef, type IndexItem, type ItemFact, type ItemRef, type ItemSection, type ItemText, type LinkRow, type RealKind } from "./types";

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
  /** Việc: mục tiêu của nó. Mục tiêu: cha gần nhất trước, rồi các cha trên nữa. */
  chain: LinkRow[];
  facts: ItemFact[];
  texts: ItemText[];
  /** Chỉ mục có dữ liệu */
  sections: ItemSection[];
  /** Dự án, lĩnh vực, ngày: trang có đủ mọi thứ của mục này */
  pageHref?: string;
  task?: Task;
  note?: Knowledge;
  goal?: Goal;
  habit?: Habit;
  /** Thói quen: id của thói quen đang theo dõi liền trên / dưới, để đổi thứ tự */
  order?: { up?: string; down?: string };
  log?: DailyLog | null;
  /** Người đang xem, do /api/item điền: để tìm đúng bản nháp nhật ký của họ trong trình duyệt */
  owner?: string;
  day?: string;
  /** Ngày: từng dòng "Học được" kèm ghi chú đã lưu từ dòng đó */
  learned?: { line: string; noteId: string | null }[];
  /** Mục tiêu: chia nhỏ xuống cấp dưới, các kỳ con và kỳ chọn sẵn. Tuần thì không có. */
  smaller?: { level: Level; word: string; periods: { key: string; label: string }[]; defaultKey: string };
  options: {
    projects: string[];
    fields: string[];
    goals: { id: string; title: string; hint: string }[];
    parents: { id: string; title: string }[];
    /** Mục tiêu: thói quen dùng để đo được */
    habits: { id: string; title: string }[];
    notes: { id: string; title: string }[];
    tasks: { id: string; title: string }[];
  };
};

/** Số dòng tối đa: liên kết trực tiếp / suy ra / được nhắc */
const MAX_DIRECT = 50;
const MAX_DERIVED = 8;
const MAX_BACKLINKS = 30;
const SNIPPET = 140;
const HABIT_DAYS = 28;

const isDone = (t: Task) => t.status === "Xong";
const named = (title: string) => title.trim() || "(Chưa đặt tên)";
/** "Tuần 52", "Tháng 12/2026" */
const shortPeriod = (g: Pick<Goal, "level" | "start">) => periodLabel(periodOf(g.level, g.start));

// ---------- Dòng liên kết ----------

const taskRow = (t: Task): LinkRow => ({ ref: itemRef("task", t.id), kind: "task", title: named(t.title), ...(t.project && { hint: t.project }), done: isDone(t) });
/** Trong ngăn chi tiết: chỉ ô tích và tên, không kèm dự án */
const taskLine = (t: Task): LinkRow => ({ ...taskRow(t), hint: undefined });
const goalRow = (g: Goal): LinkRow => ({ ref: itemRef("goal", g.id), kind: "goal", title: named(g.title), hint: shortPeriod(g), done: isGoalDone(g) });
const noteRow = (n: Knowledge): LinkRow => ({ ref: itemRef("note", n.id), kind: "note", title: named(n.title), ...(n.field && { hint: n.field }) });
const habitRow = (h: Habit): LinkRow => ({ ref: itemRef("habit", h.id), kind: "habit", title: named(h.name) });
const projectRow = (name: string): LinkRow => ({ ref: itemRef("project", name), kind: "project", title: name });
const fieldRow = (name: string): LinkRow => ({ ref: itemRef("field", name), kind: "field", title: name });
const dayTitle = (day: string) => `${weekdayName(day)}, ${formatDay(day)}`;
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
  for (const t of d.tasks) check([t.note], toVNDate(t.createdTime), () => ({ ...taskRow(t), hint: KIND_LABEL.task }));
  for (const n of d.notes) check([n.summary], noteDay(n), () => ({ ...noteRow(n), hint: KIND_LABEL.note }));
  for (const l of d.logs) if (l.date) check([l.done, l.dropped, l.learned], l.date, () => ({ ...dayRow(l.date!), hint: "Nhật ký" }));
  for (const r of d.reflections) {
    const p = periodOf(r.level, r.start);
    check([r.wentWell, r.lesson, r.grateful, r.nextFocus], r.start, () => ({ ...dayRow(r.start), title: `Nhìn lại ${periodLabel(p)}`, href: goalsHref(p) }));
  }
  return found.sort((a, b) => b.at.localeCompare(a.at)).map((f) => f.row);
}

// ---------- Tiến độ ----------

/** Cùng con số với lề trang Mục tiêu: "1/5", "14/25 ngày". Chưa có gì để đếm thì không có dòng này. */
function goalProgress(g: Goal, tasks: readonly Task[], smaller: readonly Goal[]): ItemFact[] {
  const mark = goalMark(g, [...smaller.map((c) => ({ done: isGoalDone(c) })), ...tasks.map((t) => ({ done: isDone(t) }))]);
  return mark ? [{ label: "Tiến độ", value: `${mark.big}${mark.small}${mark.note ? ` ${mark.note}` : ""}` }] : [];
}

/** Các kỳ con để chia nhỏ mục tiêu, chọn sẵn kỳ đang diễn ra. */
function smallerPeriods(g: Goal, today: string): ItemDetail["smaller"] {
  const level = CHILD_LEVEL[g.level];
  if (!level) return undefined;
  const periods = childPeriods(periodOf(g.level, g.start)).filter((p) => p.level === level);
  return {
    level,
    word: LEVEL_LABEL[level].toLowerCase(),
    periods: periods.map((p) => ({ key: p.key, label: periodLabel(p) })),
    defaultKey: (periods.find((p) => p.start <= today && today <= p.end) ?? periods[0]).key,
  };
}

/**
 * Số ngày đã làm trong 28 ngày gần nhất. Chỉ tính từ lần tích đầu tiên (thói quen mới không bị coi là lỡ những ngày trước
 * đó), hôm nay chưa tích thì chưa tính, thói quen đã tạm dừng thì tính tới ngày dừng.
 */
function habitProgress(h: Habit, done: ReadonlySet<string>, today: string): ItemFact[] {
  const first = [...done].sort()[0];
  if (!first) return [];
  const from = [first, addDays(today, 1 - HABIT_DAYS)].sort()[1];
  const byDay = Object.fromEntries([...done].map((day) => [day, [h.name]]));
  if (h.perWeek) {
    const { met, weeks } = weeksMet(h, byDay, { start: from, end: today }, today);
    return weeks ? [{ label: "Làm đủ", value: `${met}/${weeks} tuần gần đây` }] : [];
  }
  const stat = habitPeriodPct(h, byDay, from, today, today);
  return stat ? [{ label: "Đã làm", value: `${stat.count}/${stat.tracked} ngày gần đây` }] : [];
}

/** Ngày bắt đầu tạm nghỉ; dữ liệu cũ lưu ngày 1 của tháng = theo dõi hết tháng đó. */
const pausedFrom = (to: string) => (to.endsWith("-01") ? `${shiftMonth(monthOf(to), 1)}-01` : to);

// ---------- Chi tiết một mục ----------

const section = (title: string, rows: LinkRow[], max: number): ItemSection[] => (rows.length ? [{ title, rows: rows.slice(0, max) }] : []);

/** Mục tiêu đang chạy (kỳ chứa hôm nay, chưa xong), tuần đứng trước, cộng mục tiêu đang gắn. */
function goalOptions(d: LinkData, keep: readonly string[]): ItemDetail["options"]["goals"] {
  const running = (g: Goal) => !isGoalDone(g) && g.title.trim() !== "" && periodOf(g.level, d.today).start === g.start;
  return d.goals
    .filter((g) => keep.includes(g.id) || running(g))
    .sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level))
    .map((g) => ({ id: g.id, title: named(g.title), hint: shortPeriod(g) }));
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
    options: { projects: d.projects, fields: d.fields, goals: [], parents: [], habits: [], notes: [], tasks: [] } as ItemDetail["options"],
  };
  const mentioned = () => section("Được nhắc tới ở", backlinks(d, names, ref), MAX_BACKLINKS);
  const text = (label: string, value: string): ItemText[] => (value.trim() ? [{ label, text: value }] : []);
  const dayFact = (label: string, day: string | null): ItemFact[] => (day ? [{ label, value: dayTitle(day), ref: itemRef("day", day) }] : []);

  switch (kind) {
    case "task": {
      const t = d.tasks.find((x) => x.id === id);
      if (!t) return null;
      const goal = d.goals.find((g) => t.goalIds.includes(g.id));
      return {
        ...base,
        title: named(t.title),
        chain: goal ? [goalRow(goal)] : [],
        facts: isDone(t) ? dayFact("Xong ngày", t.doneOn) : [],
        sections: mentioned(),
        task: t,
        options: { ...base.options, goals: goalOptions(d, t.goalIds) },
      };
    }
    case "goal": {
      const g = d.goals.find((x) => x.id === id);
      if (!g) return null;
      const mine = d.tasks.filter((t) => g.taskIds.includes(t.id));
      const children = d.goals.filter((c) => c.parentId === g.id).sort((a, b) => a.start.localeCompare(b.start));
      return {
        ...base,
        title: named(g.title),
        chain: goalChain(d.goals, g.id).map(goalRow),
        facts: [
          { label: "Thời gian", value: periodLabel(periodOf(g.level, g.start)) },
          ...goalProgress(g, mine, children.filter((c) => c.title.trim())),
        ],
        sections: [
          ...section("Mục tiêu nhỏ hơn", children.map(goalRow), MAX_DIRECT),
          ...section("Việc của mục tiêu này", [...mine].sort(openFirst).map(taskLine), MAX_DIRECT),
          ...mentioned(),
        ],
        goal: g,
        smaller: smallerPeriods(g, d.today),
        options: {
          ...base.options,
          parents: parentOptions(d.goals, g).map((p) => ({ id: p.id, title: p.title })),
          habits: goalHabits(d.habits, periodOf(g.level, g.start), [g.habitId]).map((h) => ({ id: h.id, title: h.name })),
          tasks: d.tasks.filter((t) => !isDone(t) && t.goalIds.length === 0).map((t) => ({ id: t.id, title: named(t.title) })),
        },
      };
    }
    case "note": {
      const n = d.notes.find((x) => x.id === id);
      if (!n) return null;
      const others = sortNotes(d.notes.filter((x) => x.id !== n.id));
      return {
        ...base,
        title: named(n.title),
        facts: [
          ...(n.field ? [{ label: "Lĩnh vực", value: n.field, ref: itemRef("field", n.field) }] : []),
          ...dayFact("Ngày ghi", noteDay(n)),
        ],
        texts: text("Nội dung", n.summary),
        sections: [
          ...section("Ghi chú liên quan", others.filter((x) => n.related.includes(x.id)).map(noteRow), MAX_DIRECT),
          ...mentioned(),
        ],
        note: n,
        options: { ...base.options, notes: others.map((x) => ({ id: x.id, title: x.title })) },
      };
    }
    case "habit": {
      const h = d.habits.find((x) => x.id === id);
      if (!h) return null;
      const done = new Set(d.logs.flatMap((l) => (l.date && doneHabits(l).includes(h.name) ? [l.date] : [])));
      const { current, best } = streaks(done, d.today);
      const running = d.habits.filter((x) => !isPaused(x, d.today));
      const at = running.indexOf(h);
      const linked = d.goals.filter((g) => g.habitId === h.id).sort((a, b) => b.start.localeCompare(a.start));
      return {
        ...base,
        title: named(h.name),
        facts: [
          ...habitProgress(h, done, d.today),
          // Vài ngày mỗi tuần thì nghỉ giữa chừng là đúng ý, không đếm ngày liền
          ...(!h.perWeek && current > 1 ? [{ label: "Đang giữ", value: `${current} ngày liền` }] : []),
          ...(!h.perWeek && best > 1 && best > current ? [{ label: "Lâu nhất", value: `${best} ngày liền` }] : []),
          { label: "Bắt đầu", value: monthLabel(monthOf(h.from)) },
          ...(h.to && at < 0 ? [{ label: "Tạm nghỉ", value: `từ ${formatDay(pausedFrom(h.to))}` }] : []),
        ],
        sections: [...section("Giúp cho mục tiêu", linked.map(goalRow), MAX_DIRECT), ...mentioned()],
        habit: h,
        order: at < 0 ? {} : { up: running[at - 1]?.id, down: running[at + 1]?.id },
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
          ...section("Việc chưa xong", open.map(taskLine), MAX_DIRECT),
          ...mentioned(),
          ...section("Vừa xong", done.map(taskLine), MAX_DERIVED),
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
        sections: [...section("Ghi chú", mine.map((n) => noteRow({ ...n, field: null })), MAX_DIRECT), ...mentioned()],
        pageHref: `/knowledge?${new URLSearchParams({ field: id })}`,
      };
    }
    case "day": {
      const log = d.logs.find((l) => l.date === id) ?? null;
      const habitsDone = log ? doneHabits(log) : [];
      const open = d.tasks.filter((t) => !isDone(t));
      return {
        ...base,
        title: dayTitle(id),
        texts: log ? [...text("Nhật ký", log.done), ...text("Còn dở", log.dropped)] : [],
        learned: learnedLines(log?.learned ?? "", Object.fromEntries(d.notes.map((n) => [mentionKey(n.title), n.id]))),
        sections: [
          ...section("Việc xong", d.tasks.filter((t) => isDone(t) && t.doneOn === id).map(taskLine), MAX_DIRECT),
          ...section("Việc định làm", open.filter((t) => t.plannedOn === id).map(taskLine), MAX_DIRECT),
          ...section("Đến hạn ngày này", open.filter((t) => t.deadline === id && t.plannedOn !== id).map(taskLine), MAX_DIRECT),
          ...section("Ghi chú", sortNotes(d.notes.filter((n) => noteDay(n) === id)).map(noteRow), MAX_DIRECT),
          ...section("Thói quen đã làm", d.habits.filter((h) => habitsDone.includes(h.name)).map(habitRow), MAX_DIRECT),
        ],
        pageHref: `/journal?month=${id.slice(0, 7)}#${id}`,
        log,
        day: id,
      };
    }
  }
}
