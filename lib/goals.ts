// Mục tiêu xếp tầng (SPEC.md mục 5.3). Hàm thuần.
import { addDays, daysBetween } from "./date";
import { habitPeriodPct } from "./habits";
import type { Habit } from "./types";
import { LEVEL_LABEL, monthOf, monthsOfWeek, periodOf, weekName, type Level, type Period } from "./period";

export type GoalType = "Ưu tiên" | "Thường";
export const GOAL_TYPES: GoalType[] = ["Ưu tiên", "Thường"];

export type Goal = {
  id: string;
  title: string;
  level: Level;
  /** Cột "Kỳ": ngày đầu kỳ, YYYY-MM-DD */
  start: string;
  type: GoalType;
  /** Cột "Xong" — tích tay */
  done: boolean;
  /** Relation "Thói quen" + "Ngưỡng %" (SPEC.md mục 5.3) */
  habitId: string | null;
  threshold: number | null;
  /** Relation "Tasks" */
  taskIds: string[];
  /** Mục tiêu tuần thuộc mục tiêu tháng nào (SPEC.md mục 12.2); null với cấp khác hoặc chưa gắn */
  parentId: string | null;
  /** Tự xong (chỉ tính trên web, không ghi ngược vào cột Xong) — server tính bằng `autoStatus` */
  autoDone?: boolean;
  auto?: AutoInfo[];
};

export type AutoInfo =
  | { kind: "habit"; habit: string; /** Số ngày đã làm, số ngày cần làm để đạt, và số ngày nhiều nhất làm được trong kỳ */ count: number; need: number; most: number }
  | { kind: "tasks"; done: number; total: number };

export const DEFAULT_THRESHOLD = 80;
/** Số ngày phải làm để đạt `percent` % của `most` ngày. Trừ một chút vì số lẻ của máy tính (21 × 100 / 100 không được thành 22). */
const daysFor = (percent: number, most: number) => Math.ceil((percent * most) / 100 - 1e-9);

/**
 * Người dùng nói bằng số ngày ("8 ngày"), database giữ số phần trăm: tìm số phần trăm ra đúng số ngày đó; kỳ dài quá 100 ngày thì lấy
 * số gần nhất. Ngoài khoảng 1 tới `most` → null.
 */
export function percentFor(days: number, most: number): number | null {
  if (!Number.isInteger(days) || days < 1 || days > most) return null;
  let best = 1;
  for (let p = 1; p <= 100; p++) if (Math.abs(daysFor(p, most) - days) <= Math.abs(daysFor(best, most) - days)) best = p;
  return best;
}

/** Xong = tích tay hoặc tự xong. */
export const isGoalDone = (g: Goal) => g.done || g.autoDone === true;

/**
 * Tự xong (SPEC.md mục 5.3): (a) thói quen gắn kèm đạt ngưỡng: hết kỳ thì xét %, chưa hết kỳ thì phải làm đủ số ngày của
 * cả kỳ (ngày đầu tích 1/1 = 100% chưa phải là xong); hoặc (b) mọi việc gắn đã xong.
 * `taskDone`: id task → đã xong chưa; task đã xóa khỏi Notion (không có trong map) thì bỏ qua.
 */
export function autoStatus(
  goal: Goal,
  ctx: { period: Period; today: string; habits: Habit[]; doneByDay: Record<string, string[]>; taskDone: Map<string, boolean> },
): { autoDone: boolean; auto: AutoInfo[] } {
  const auto: AutoInfo[] = [];
  let autoDone = false;

  const habit = goal.habitId ? ctx.habits.find((h) => h.id === goal.habitId) : undefined;
  if (habit && goal.threshold !== null) {
    const stat = habitPeriodPct(habit, ctx.doneByDay, ctx.period.start, ctx.period.end, ctx.today);
    const from = habit.from > ctx.period.start && habit.from <= ctx.period.end ? habit.from : ctx.period.start;
    const all = daysBetween(from, ctx.period.end) + 1;
    // Ngày tạm nghỉ mà không làm thì không đòi; nghỉ trọn cả kỳ thì giữ số cũ để khỏi ra "0 ngày"
    let rested = 0;
    for (const p of habit.pauses ?? [])
      for (let d = p.from > from ? p.from : from; d < p.to && d <= ctx.period.end; d = addDays(d, 1)) if (!ctx.doneByDay[d]?.includes(habit.name)) rested++;
    const days = rested < all ? all - rested : all;
    const most = (days * (habit.perWeek ?? 7)) / 7;
    const need = daysFor(goal.threshold, most);
    auto.push({ kind: "habit", habit: habit.name, count: stat?.count ?? 0, need, most: Math.ceil(most) });
    if (stat && (ctx.period.end < ctx.today ? stat.pct >= goal.threshold : stat.count >= need)) autoDone = true;
  }

  const known = goal.taskIds.filter((id) => ctx.taskDone.has(id));
  if (known.length) {
    const done = known.filter((id) => ctx.taskDone.get(id)).length;
    auto.push({ kind: "tasks", done, total: known.length });
    if (done === known.length) autoDone = true;
  }
  return { autoDone, auto };
}

export const MAX_GOAL_TITLE = 300;

export const goalsOf = (goals: Goal[], p: Period) => goals.filter((g) => g.level === p.level && g.start === p.start);

/** Loại mục tiêu không còn hiện trên giao diện (v3), nhưng mục tiêu cũ đánh "Ưu tiên" vẫn xếp đầu; còn lại giữ thứ tự tạo. */
export const sortGoals = (goals: readonly Goal[]) => [...goals].sort((a, b) => GOAL_TYPES.indexOf(a.type) - GOAL_TYPES.indexOf(b.type));

/** Thói quen gắn được vào mục tiêu của kỳ: có theo dõi ở ít nhất một tháng của kỳ, hoặc đang gắn sẵn (`keep`). */
export const goalHabits = (habits: readonly Habit[], p: Period, keep: readonly (string | null)[]) =>
  habits
    .filter((h) => (monthOf(h.from) <= monthOf(p.end) && (h.to === null || monthOf(h.to) >= monthOf(p.start))) || keep.includes(h.id))
    .map((h) => ({ id: h.id, name: h.name }));

/** Tên kỳ ngắn: "2026", "Quý 4", "Tháng 12", "Tuần 14–20/12". */
export function periodName(level: Level, start: string): string {
  const { key, end } = periodOf(level, start);
  if (level === "year") return key;
  if (level === "week") return weekName(start, end);
  return `${LEVEL_LABEL[level]} ${Number(level === "month" ? key.slice(5) : key.slice(6))}`;
}

// ---------- Chuỗi tuần → tháng → quý → năm (SPEC.md mục 13.2) ----------

/** Cấp của cha: tuần thuộc tháng, tháng thuộc quý, quý thuộc năm. */
export const PARENT_LEVEL: Record<Level, Level | null> = { week: "month", month: "quarter", quarter: "year", year: null };
export const CHILD_LEVEL: Record<Level, Level | null> = { year: "quarter", quarter: "month", month: "week", week: null };

type Slot = Pick<Goal, "level" | "start">;

/** Cha đúng một cấp trên và kỳ của cha chứa kỳ của con (tuần: tháng mà tuần chạm tới). */
export function canParent(child: Slot, parent: Slot): boolean {
  if (PARENT_LEVEL[child.level] !== parent.level) return false;
  if (child.level === "week") return monthsOfWeek(child.start).includes(monthOf(parent.start));
  return periodOf(parent.level, child.start).start === parent.start;
}

/** Các mục tiêu làm cha được cho một mục tiêu ở `child`. */
export const parentOptions = (goals: Goal[], child: Slot) => goals.filter((g) => g.title.trim() && canParent(child, g));

/** Chuỗi cha của mục tiêu, gần nhất trước; dừng ở mục tiêu đã xoá hoặc không có. */
export function goalChain(goals: readonly Goal[], id: string): Goal[] {
  const byId = new Map(goals.map((g) => [g.id, g]));
  const chain: Goal[] = [];
  for (let p = byId.get(id)?.parentId; p && chain.length < 3; p = byId.get(p)?.parentId) {
    const g = byId.get(p);
    if (!g) break;
    chain.push(g);
  }
  return chain;
}
