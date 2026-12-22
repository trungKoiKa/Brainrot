// Thói quen (SPEC.md mục 5.3). Hàm thuần; tháng là "YYYY-MM", ngày là "YYYY-MM-DD" (giờ VN).
import { addDays } from "./date";
import type { Habit } from "./types";
import { daysOfMonth, monthOf } from "./period";

/** Thói quen có sẵn cột checkbox riêng trong Daily Log từ v0.1 — ngày cũ chỉ tích checkbox vẫn tính là đã làm. */
export const LEGACY_EXERCISE = "Tập thể dục";

export const MAX_HABIT_NAME = 60;

/** Gợi ý bấm nhanh khi chưa có thói quen nào. */
export const SUGGESTED_HABITS = ["Uống đủ nước", "Đọc sách", LEGACY_EXERCISE, "Ngủ sớm"] as const;

/** Các thói quen đã làm trong một ngày Daily Log: cột "Thói quen" + checkbox "Tập thể dục" cũ. */
export function doneHabits(log: { habits: string[]; exercised: boolean }): string[] {
  return log.exercised && !log.habits.includes(LEGACY_EXERCISE) ? [...log.habits, LEGACY_EXERCISE] : log.habits;
}

/** Thói quen có được theo dõi trong tháng `month` không: Từ tháng ≤ month ≤ Đến tháng (trống = vẫn theo dõi). */
export const isHabitActive = (h: Habit, month: string) => monthOf(h.from) <= month && (h.to === null || monthOf(h.to) >= month);

/** Thói quen theo dõi trong tháng `month`, theo thứ tự. */
export function habitsForMonth(habits: Habit[], month: string): Habit[] {
  return habits
    .filter((h) => isHabitActive(h, month))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "vi"));
}

/** Chuỗi ngày liên tiếp: `current` tính tới hôm nay (hôm nay chưa tích thì tính tới hôm qua), `best` là dài nhất. */
export function streaks(done: Set<string>, today: string): { current: number; best: number } {
  let current = 0;
  for (let d = done.has(today) ? today : addDays(today, -1); done.has(d); d = addDays(d, -1)) current++;
  let best = 0;
  for (const d of done) {
    if (done.has(addDays(d, -1))) continue; // chỉ đếm từ ngày đầu mỗi chuỗi
    let run = 1;
    while (done.has(addDays(d, run))) run++;
    best = Math.max(best, run);
  }
  return { current, best };
}

// ---------- Ngày nào được tính vào mẫu số ----------
// Cột from / to kiểu ngày. Dữ liệu cũ lưu ngày 1 của tháng = tính cả tháng; từ v3 lưu đúng ngày bắt đầu / ngày tạm dừng.
// `isHabitActive` vẫn theo tháng: các ngày khác trong tháng đó vẫn tích bù được, chỉ là không bị tính là lỡ.

const lastDayOf = (month: string) => daysOfMonth(month).at(-1)!;
const isFirstOfMonth = (day: string) => day.endsWith("-01");

/** Giá trị `to` khi tạm dừng vào ngày `today`. Ngày 1 của tháng nghĩa là "hết tháng đó", nên dừng đúng ngày 1 thì lùi một ngày. */
export const pauseDay = (today: string) => (isFirstOfMonth(today) ? addDays(today, -1) : today);

/** Đang tạm dừng: từ hôm nay không cần làm nữa. */
export function isPaused(h: Habit, today: string): boolean {
  if (h.to === null) return false;
  return isFirstOfMonth(h.to) ? monthOf(h.to) < monthOf(today) : h.to <= today;
}

/**
 * Khoảng ngày tính vào mẫu số. Đầu: ngày bắt đầu, lùi về ngày tích sớm nhất trong tháng đó nếu người dùng tích bù.
 * Cuối: ngày trước hôm tạm dừng (hôm tạm dừng chỉ tính nếu đã làm), kéo tới ngày tích muộn nhất trong tháng đó.
 */
function countedSpan(h: Habit, done: ReadonlySet<string>): { start: string; end: string | null } {
  let start = h.from;
  let end = h.to === null ? null : isFirstOfMonth(h.to) ? lastDayOf(monthOf(h.to)) : addDays(h.to, -1);
  for (const d of done) {
    if (d < start && monthOf(d) === monthOf(h.from)) start = d;
    if (h.to !== null && end !== null && d > end && monthOf(d) === monthOf(h.to)) end = d;
  }
  return { start, end };
}

/** Các ngày trong `days` được tính: đã qua, trong khoảng theo dõi; hôm nay chỉ tính khi đã làm (chưa hết ngày thì chưa phải lỡ). */
function countedDays(h: Habit, done: ReadonlySet<string>, days: readonly string[], today: string): string[] {
  const { start, end } = countedSpan(h, done);
  return days.filter(
    (d) => (d < today || (d === today && done.has(d))) && d >= start && (end === null || d <= end) && isHabitActive(h, monthOf(d)),
  );
}

const doneDays = (h: Habit, doneByDay: Record<string, string[]>) => new Set(Object.keys(doneByDay).filter((d) => doneByDay[d].includes(h.name)));

export type HabitRow = {
  habit: Habit;
  /** Các ngày đã làm trong khoảng đang xem */
  done: Set<string>;
  count: number;
  /** Số ngày được tính (mẫu số của %) */
  tracked: number;
  pct: number;
};

/** Thói quen được theo dõi ở ít nhất một tháng của `days`, theo thứ tự. */
export function habitsForDays(habits: Habit[], days: string[]): Habit[] {
  const months = [...new Set(days.map(monthOf))];
  return habits
    .filter((h) => months.some((m) => isHabitActive(h, m)))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "vi"));
}

/**
 * Số liệu thói quen cho một dãy ngày bất kỳ: tuần, tháng, quý, năm (SPEC.md mục 5.3).
 * `doneByDay`: ngày → tên thói quen đã làm (đã gộp checkbox cũ bằng `doneHabits`); nên có cả tháng chứa ngày đầu tiên để
 * biết người dùng có tích bù trước ngày bắt đầu không. Thói quen đã tạm dừng trước `days` thì không có hàng.
 */
export function rangeStats(habits: Habit[], doneByDay: Record<string, string[]>, days: string[], today: string): HabitRow[] {
  return habitsForDays(habits, days).flatMap((habit) => {
    const all = doneDays(habit, doneByDay);
    const { end } = countedSpan(habit, all);
    if (end !== null && end < days[0]) return [];
    const counted = countedDays(habit, all, days, today);
    const done = new Set(counted.filter((d) => all.has(d)));
    return [{ habit, done, count: done.size, tracked: counted.length, pct: counted.length ? Math.round((done.size / counted.length) * 100) : 0 }];
  });
}

/** Câu kết đầu trang Thói quen: "Tháng 12: đều nhất là Đọc sách, 18/22 ngày". Không có thói quen nào → null. */
export function habitHeadline(label: string, rows: HabitRow[]): string | null {
  if (rows.length === 0) return null;
  // Thói quen mới 1/1 ngày không thắng thói quen 18/22: chỉ so những cái đã theo dõi từ nửa thời gian trở lên
  const most = Math.max(...rows.map((r) => r.tracked));
  const [best] = rows
    .filter((r) => r.count > 0 && r.tracked * 2 >= most)
    .sort((a, b) => b.count / b.tracked - a.count / a.tracked || b.count - a.count);
  const top = best ?? rows.find((r) => r.count > 0);
  if (!top) return `${label}: chưa tích ngày nào`;
  // Mới một, hai ngày thì so sánh "đều nhất" chưa có nghĩa
  if (rows.length > 1 && most < 3) return `${label}: đã tích ${rows.reduce((n, r) => n + r.count, 0)} lần`;
  const score = `${top.count}/${top.tracked} ngày`;
  return rows.length === 1 ? `${label}: ${top.habit.name} ${score}` : `${label}: đều nhất là ${top.habit.name}, ${score}`;
}

/**
 * Thói quen khác đã dùng tên này trong những tháng chồng lên khoảng [from, to]. Ngày đã làm được ghép theo tên trong từng
 * tháng, nên hai thói quen trùng tên trùng tháng sẽ lẫn lịch sử của nhau.
 */
export function nameClash(habits: Habit[], name: string, span: { from: string; to: string | null }, exceptId?: string): Habit | undefined {
  const key = name.toLowerCase();
  return habits.find(
    (h) =>
      h.id !== exceptId &&
      h.name.toLowerCase() === key &&
      (span.to === null || monthOf(h.from) <= monthOf(span.to)) &&
      (h.to === null || monthOf(h.to) >= monthOf(span.from)),
  );
}

/** Đưa thói quen `id` vào chỗ của `targetId`; trả các số thứ tự cần ghi lại (đánh 1..n để không trùng số). */
export function reorder(habits: Habit[], id: string, targetId: string): { id: string; order: number }[] {
  const list = [...habits].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "vi"));
  const from = list.findIndex((h) => h.id === id);
  const to = list.findIndex((h) => h.id === targetId);
  if (from === -1 || to === -1 || from === to) return [];
  list.splice(to, 0, ...list.splice(from, 1));
  return list.flatMap((h, i) => (h.order === i + 1 ? [] : [{ id: h.id, order: i + 1 }]));
}

/** Bật/tắt một thói quen trong danh sách của ngày, giữ thứ tự ổn định. */
export function toggleHabit(list: string[], name: string, on: boolean): string[] {
  const rest = list.filter((n) => n !== name);
  return on ? [...rest, name] : rest;
}

/**
 * % một thói quen trong khoảng [start, end] tính tới hôm nay (SPEC.md mục 5.3), cùng quy tắc với `rangeStats`.
 * Chưa có ngày nào được tính (kỳ tương lai, thói quen chưa bắt đầu, mới tạo hôm nay) → null.
 */
export function habitPeriodPct(habit: Habit, doneByDay: Record<string, string[]>, start: string, end: string, today: string) {
  const days: string[] = [];
  for (let d = start; d <= end && d <= today; d = addDays(d, 1)) days.push(d);
  const all = doneDays(habit, doneByDay);
  const counted = countedDays(habit, all, days, today);
  const count = counted.filter((d) => all.has(d)).length;
  return counted.length ? { pct: Math.round((count / counted.length) * 100), count, tracked: counted.length } : null;
}
