// Mục tiêu xếp tầng (SPEC.md mục 5.3). Hàm thuần.
import { daysBetween } from "./date";
import { habitPeriodPct } from "./habits";
import type { Habit } from "./types";
import { LEVEL_LABEL, monthOf, monthsOfWeek, periodOf, type Level, type Period } from "./period";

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
  | { kind: "habit"; habit: string; pct: number | null; threshold: number }
  | { kind: "tasks"; done: number; total: number };

export const DEFAULT_THRESHOLD = 80;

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
    const pct = stat?.pct ?? null;
    auto.push({ kind: "habit", habit: habit.name, pct, threshold: goal.threshold });
    const from = habit.from > ctx.period.start ? habit.from : ctx.period.start;
    const need = ((daysBetween(from, ctx.period.end) + 1) * goal.threshold) / 100;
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

type Step = { done: boolean };

/**
 * Phần sáng của vầng trăng (0..1): tích tay thì tròn; gắn thói quen thì theo % thói quen; còn lại là phần việc và mục
 * tiêu nhỏ hơn đã xong. Chưa gắn gì thì rỗng.
 */
export function goalProgress(goal: Pick<Goal, "done" | "auto" | "autoDone">, tasks: readonly Step[], children: readonly Step[]): number {
  if (goal.done || goal.autoDone) return 1;
  const habit = goal.auto?.find((a) => a.kind === "habit");
  if (habit) return (habit.pct ?? 0) / 100;
  const steps = [...tasks, ...children];
  return steps.length ? steps.filter((s) => s.done).length / steps.length : 0;
}

/** "2/5 việc", "5 việc" khi chưa xong việc nào (không ghi 0/5). */
const countText = (steps: readonly Step[], unit: string) => {
  const done = steps.filter((s) => s.done).length;
  return `${done ? `${done}/` : ""}${steps.length} ${unit}`;
};

/** Số đi cạnh vầng trăng; null khi chưa có gì để đếm. `childUnit`: "mục tiêu tháng". */
export function goalProgressText(goal: Pick<Goal, "done" | "auto" | "autoDone">, tasks: readonly Step[], children: readonly Step[], childUnit: string): string | null {
  if (goal.done) return "Đã xong";
  const habit = goal.auto?.find((a) => a.kind === "habit");
  if (habit && goal.autoDone) return `${habit.habit} ${habit.pct}% số ngày, đã đạt`;
  if (habit) return habit.pct ? `${habit.habit} ${habit.pct}% số ngày, cần ${habit.threshold}%` : `${habit.habit}, cần ${habit.threshold}% số ngày`;
  const parts = [...(tasks.length ? [countText(tasks, "việc")] : []), ...(children.length ? [countText(children, childUnit)] : [])];
  return parts.join(", ") || null;
}

/** Tên kỳ ngắn: "2026", "Quý 4", "Tháng 12", "Tuần 51". */
export function periodName(level: Level, start: string): string {
  const { key } = periodOf(level, start);
  if (level === "year") return key;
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
