// Nội dung của thông báo nhắc mỗi ngày (SPEC.md mục 5.5). Hàm thuần.
import { habitsForMonth, weekCount } from "./habits";
import { monthOf } from "./period";
import { dayRows } from "./today";
import type { Habit, Task } from "./types";

export type Reminder = { title: string; body: string };

const MAX_NAMES = 3;
const list = (names: string[]) => names.slice(0, MAX_NAMES).join(", ") + (names.length > MAX_NAMES ? ` và ${names.length - MAX_NAMES} mục nữa` : "");

export function reminder({ today, tasks, habits, doneByDay }: { today: string; tasks: Task[]; habits: Habit[]; doneByDay: Record<string, string[]> }): Reminder {
  const { rows, suggesting } = dayRows(today, tasks);
  const open = suggesting ? [] : rows.filter((r) => r.task.status !== "Xong").map((r) => r.task.title);
  const left = habitsForMonth(habits, monthOf(today))
    .filter((h) => !doneByDay[today]?.includes(h.name) && !(h.perWeek && weekCount(h.name, doneByDay, today) >= h.perWeek))
    .map((h) => h.name);
  if (open.length) return { title: `Còn ${open.length} việc hôm nay`, body: list(open) + (left.length ? `\nThói quen: ${list(left)}` : "") };
  if (left.length) return { title: "Thói quen hôm nay", body: list(left) };
  if (rows.length && !suggesting) return { title: "Hôm nay xong hết rồi", body: "Viết vài dòng nhật ký nhé." };
  return { title: "Hôm nay bạn cần làm gì?", body: "Ghi một việc vào Hôm nay." };
}
