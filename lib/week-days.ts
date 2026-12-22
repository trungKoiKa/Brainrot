// Xếp việc theo ngày cho trang Việc: nhóm Trễ / Hôm nay / Sắp tới / Để sau và 7 thẻ của tuần. Hàm thuần.
import { addDays, daysBetween, formatDay, weekdayShort } from "./date";
import { compareTasks } from "./today";
import type { Task } from "./types";

export type TaskGroup = "late" | "today" | "soon" | "later";

const daysOf = (t: Task) => [t.plannedOn, t.deadline].filter((d) => d !== null).sort();

/** Nhóm của một việc chưa xong, theo ngày sớm nhất trong Ngày làm và Hạn chót. */
export function taskGroup(t: Task, today: string): TaskGroup {
  const [first] = daysOf(t);
  if (!first) return "later";
  return first < today ? "late" : first === today ? "today" : "soon";
}

/** Các nhóm có việc, theo thứ tự cần làm trước; trong nhóm: ngày sớm trước, rồi mức ưu tiên cũ. */
export function groupTasks(open: Task[], today: string): { group: TaskGroup; tasks: Task[] }[] {
  const byDay = (a: Task, b: Task) => (daysOf(a)[0] ?? "").localeCompare(daysOf(b)[0] ?? "") || compareTasks(a, b);
  return (["late", "today", "soon", "later"] as const)
    .map((group) => ({ group, tasks: open.filter((t) => taskGroup(t, today) === group).sort(byDay) }))
    .filter((g) => g.tasks.length > 0);
}

export type DayNote = { text: string; urgent: boolean };

/** Ngày làm: "từ hôm qua", "từ 20/12" khi trễ; "hôm nay", "ngày mai", "T6 25/12". */
export function plannedNote(day: string, today: string): DayNote {
  const left = daysBetween(today, day);
  if (left < 0) return { text: left === -1 ? "từ hôm qua" : `từ ${formatDay(day, true)}`, urgent: true };
  return { text: left === 0 ? "hôm nay" : left === 1 ? "ngày mai" : `${weekdayShort(day)} ${formatDay(day, true)}`, urgent: false };
}

/** Một nhãn ngày cho dòng việc: hạn chót đã tới trước, rồi trễ lịch, rồi ngày làm, rồi hạn chót còn xa. */
export function taskNote(t: Task, today: string): DayNote | null {
  if (t.deadline && t.deadline <= today) {
    const over = daysBetween(t.deadline, today);
    return { text: over ? `quá hạn chót ${over} ngày` : "hạn chót hôm nay", urgent: true };
  }
  if (t.plannedOn && t.plannedOn !== today) return plannedNote(t.plannedOn, today);
  return t.deadline ? { text: `hạn chót ${formatDay(t.deadline, true)}`, urgent: false } : null;
}

export type DayTask = Task & { /** chỉ có mặt vì Hạn rơi vào ngày này */ dueOnly: boolean };
export type DayCardData = {
  date: string;
  tasks: DayTask[];
  doneCount: number;
  total: number;
};

/**
 * Task thuộc một ngày (mỗi task tối đa một lần): Ngày làm là ngày đó; hoặc đã xong đúng ngày đó;
 * hoặc Hạn là ngày đó mà chưa xếp Ngày làm ngày khác (nhãn "hạn").
 */
export function tasksOnDay(tasks: Task[], date: string): DayTask[] {
  const out: DayTask[] = [];
  for (const t of tasks) {
    const done = t.status === "Xong";
    if (t.plannedOn === date || (done && t.doneOn === date)) out.push({ ...t, dueOnly: false });
    else if (t.deadline === date && !done && !t.plannedOn) out.push({ ...t, dueOnly: true });
  }
  return out;
}

/** 7 thẻ Thứ Hai → Chủ nhật. */
export function weekDayCards(weekStart: string, tasks: Task[]): DayCardData[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    const dayTasks = tasksOnDay(tasks, date);
    return { date, tasks: dayTasks, doneCount: dayTasks.filter((t) => t.status === "Xong").length, total: dayTasks.length };
  });
}
