// Xếp việc theo ngày cho màn Việc (SPEC.md mục 5.2): Trễ, từng ngày, Để sau. Hàm thuần.
import { addDays, daysBetween, formatDay, weekdayShort } from "./date";
import { compareTasks } from "./today";
import type { Task } from "./types";

const WEEKDAY = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
const weekdayIndex = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();

export const isSunday = (day: string) => weekdayIndex(day) === 0;

/** "late", "later", hoặc ngày YYYY-MM-DD */
export type TaskGroup = string;

/** Nhóm của một việc chưa xong: quá ngày làm hay quá hạn là trễ; làm hoặc hạn hôm nay là hôm nay; còn lại theo ngày làm. */
export function taskGroup(t: Task, today: string): TaskGroup {
  const past = (d: string | null) => d !== null && d < today;
  if (past(t.plannedOn) || past(t.deadline)) return "late";
  if (t.plannedOn === today || t.deadline === today) return today;
  return t.plannedOn ?? "later";
}

const firstDay = (t: Task) => [t.plannedOn, t.deadline].filter((d) => d !== null).sort()[0] ?? "";

/**
 * Các nhóm có việc: trễ, rồi từng ngày, rồi để sau. Trong nhóm: trễ lâu nhất trước; hôm nay thì việc quan trọng trước;
 * để sau thì hạn gần trước; bằng nhau thì theo mức ưu tiên cũ.
 */
export function groupTasks(open: Task[], today: string): { group: TaskGroup; tasks: Task[] }[] {
  const by = new Map<TaskGroup, Task[]>();
  for (const t of open) {
    const g = taskGroup(t, today);
    by.set(g, [...(by.get(g) ?? []), t]);
  }
  const top = (t: Task) => (t.topOn === today ? 0 : 1);
  const order = (group: TaskGroup) => (a: Task, b: Task) =>
    (group === "late" ? firstDay(a).localeCompare(firstDay(b)) : group === "later" ? (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999") : top(a) - top(b)) || compareTasks(a, b);
  const days = [...by.keys()].filter((g) => g !== "late" && g !== "later").sort();
  return ["late", ...days, "later"].flatMap((group) => {
    const tasks = by.get(group);
    return tasks ? [{ group, tasks: tasks.sort(order(group)) }] : [];
  });
}

/** Lề của một ngày: con số, dòng nhỏ dưới số, và tên đủ nghĩa cho trình đọc màn hình. */
export function dayHeading(day: string, today: string): { mark: string; note: string; label: string } {
  const left = daysBetween(today, day);
  const weekday = WEEKDAY[weekdayIndex(day)];
  const near = left === 0 ? "Hôm nay" : left === 1 ? "Ngày mai" : null;
  return {
    mark: String(Number(day.slice(8))),
    // Từ một tuần trở đi thì thứ không đủ để biết là ngày nào
    note: near ?? (left < 7 ? weekday : `${weekday}, tháng ${Number(day.slice(5, 7))}`),
    label: `${near ? `${near}, ` : ""}${weekday} ${formatDay(day)}`,
  };
}

export type DayNote = { text: string; urgent: boolean };

/** Ngày làm: "từ hôm qua", "từ 20/12" khi trễ; "hôm nay", "ngày mai", "T6 25/12". */
export function plannedNote(day: string, today: string): DayNote {
  const left = daysBetween(today, day);
  if (left < 0) return { text: day === addDays(today, -1) ? "từ hôm qua" : `từ ${formatDay(day, true)}`, urgent: true };
  return { text: left === 0 ? "hôm nay" : left === 1 ? "ngày mai" : `${weekdayShort(day)} ${formatDay(day, true)}`, urgent: false };
}
