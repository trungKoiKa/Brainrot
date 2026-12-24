// Quy tắc của trang Today (SPEC.md mục 5). Hàm thuần, không gọi database → dễ kiểm tra.
import { addDays, daysBetween, formatDay } from "./date";
import type { Priority, Task } from "./types";

const PRIORITY_RANK: Record<Priority, number> = { Cao: 0, Vừa: 1, Thấp: 2 };

const isOpen = (t: Task) => t.status !== "Xong";

/** Ưu tiên Cao > Vừa > Thấp, rồi deadline gần nhất; không có deadline xếp cuối. */
export function compareTasks(a: Task, b: Task): number {
  const pa = a.priority ? PRIORITY_RANK[a.priority] : 3;
  const pb = b.priority ? PRIORITY_RANK[b.priority] : 3;
  if (pa !== pb) return pa - pb;
  if (a.deadline === b.deadline) return 0;
  if (!a.deadline) return 1;
  if (!b.deadline) return -1;
  return a.deadline < b.deadline ? -1 : 1;
}

export type LateTask = Task & { plannedOn: string; lateDays: number };
export type TodayPlan = {
  /** Ngày làm = hôm nay */
  planned: Task[];
  /** Ngày làm < hôm nay, chưa xong */
  late: LateTask[];
  /** Hạn chót là hôm nay hoặc đã qua, chưa xếp làm hôm nay */
  due: Task[];
  /** Cả ba nhóm trống → gợi ý 3 task ưu tiên cao nhất chưa xếp lịch */
  suggest: Task[];
};

/** Số việc tối đa của "3 việc hôm nay" (SPEC.md mục 12.1). */
export const MAX_TOP = 3;

/** "3 việc" của ngày `day` (kể cả việc đã xong), theo ưu tiên. */
export const topOf = (day: string, tasks: Task[]): Task[] => tasks.filter((t) => t.topOn === day).sort(compareTasks);

/**
 * Khối "Hôm nay làm" (SPEC.md mục 5.1). Chỉ task chưa xong; mỗi task chỉ thuộc một nhóm.
 * Việc đã nằm trong "3 việc hôm nay" không lặp lại ở đây (SPEC.md mục 12.1).
 */
export function planToday(today: string, tasks: Task[]): TodayPlan {
  const open = tasks.filter((t) => isOpen(t) && t.topOn !== today);
  const planned = open.filter((t) => t.plannedOn === today).sort(compareTasks);
  const late = open
    .filter((t): t is Task & { plannedOn: string } => t.plannedOn !== null && t.plannedOn < today)
    .map((t) => ({ ...t, lateDays: daysBetween(t.plannedOn, today) }))
    .sort((a, b) => a.plannedOn.localeCompare(b.plannedOn) || compareTasks(a, b));
  const due = open.filter((t) => t.deadline !== null && t.deadline <= today && (t.plannedOn === null || t.plannedOn > today)).sort(compareTasks);
  const empty = planned.length + late.length + due.length === 0;
  const suggest = empty ? open.filter((t) => t.plannedOn === null).sort(compareTasks).slice(0, 3) : [];
  return { planned, late, due, suggest };
}

export type DayRow = { task: Task; state: "top" | "late" | "due" | "plan" | "suggest" };
export type DayList = {
  rows: DayRow[];
  /** Hôm nay chưa xếp việc nào: `rows` là vài việc chưa có ngày để chọn */
  suggesting: boolean;
  /** "Đã xong `done` trên `total` việc hôm nay"; `total` = 0 thì không nói gì. Việc gợi ý chưa làm không tính. */
  done: number;
  total: number;
};

/**
 * Danh sách của màn Hôm nay: việc có sao, trễ, tới hạn, rồi việc xếp hôm nay. Việc xong hôm nay ở nguyên chỗ cũ (để bỏ
 * tích được), kể cả việc vốn chưa xếp ngày.
 */
export function dayRows(today: string, tasks: Task[]): DayList {
  const isDoneToday = (t: Task) => !isOpen(t) && t.doneOn === today;
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const rowsOf = (list: Task[], state: DayRow["state"]): DayRow[] => list.map((t) => ({ task: byId.get(t.id) ?? t, state }));
  // Chia nhóm như thể việc xong hôm nay vẫn chưa xong
  const p = planToday(today, tasks.map((t) => (isDoneToday(t) ? { ...t, status: null } : t)));
  let rows = [...rowsOf(topOf(today, tasks), "top"), ...rowsOf(p.late, "late"), ...rowsOf(p.due, "due"), ...rowsOf(p.planned, "plan")];

  let suggesting = false;
  if (rows.length === 0) {
    rows = rowsOf(p.suggest, "suggest");
    if (rows.every((r) => !isOpen(r.task))) rows = rowsOf(planToday(today, tasks).suggest, "suggest");
    suggesting = rows.length > 0;
  }
  const extra = tasks.filter((t) => isDoneToday(t) && !rows.some((r) => r.task.id === t.id));
  rows = [...rows, ...rowsOf(extra, "plan")];
  const done = rows.filter((r) => !isOpen(r.task)).length;
  return { rows, suggesting, done, total: suggesting ? done : rows.length };
}

/** Nhãn việc trễ: "từ hôm qua", "từ 20/12". */
export const sinceLabel = (plannedOn: string, today: string) => (plannedOn === addDays(today, -1) ? "từ hôm qua" : `từ ${formatDay(plannedOn, true)}`);

/** Việc chưa xong đã xếp cho ngày `day`. */
export const plannedFor = (day: string, tasks: Task[]): Task[] => tasks.filter((t) => isOpen(t) && t.plannedOn === day).sort(compareTasks);

/** Ngày gần nhất sau hôm nay có việc, để màn Hôm nay trống vẫn nói sắp tới có gì. */
export function nextUp(today: string, tasks: Task[]): { day: string; tasks: Task[] } | null {
  const day = tasks.flatMap((t) => (isOpen(t) && t.plannedOn && t.plannedOn > today ? [t.plannedOn] : [])).sort()[0];
  return day ? { day, tasks: plannedFor(day, tasks) } : null;
}

/**
 * Việc chọn được cho ngày mai (khối Cuối ngày): mọi việc hôm nay còn dở (kể cả trễ), rồi vài việc chưa có ngày; trong nhóm thì
 * ưu tiên cao trước. Việc đã xếp ngày mai không nằm ở đây, chỉ đếm (`plannedFor`), để không chiếm chỗ của việc còn dở.
 */
export function tomorrowCandidates(today: string, tasks: Task[], limit = 8): Task[] {
  const open = tasks.filter(isOpen);
  const unfinished = open.filter((t) => t.plannedOn !== null && t.plannedOn <= today).sort(compareTasks);
  const unplanned = open.filter((t) => t.plannedOn === null).sort(compareTasks);
  return [...unfinished, ...unplanned].slice(0, Math.max(limit, unfinished.length));
}
