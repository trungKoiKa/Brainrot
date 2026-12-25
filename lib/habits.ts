// Thói quen (SPEC.md mục 5.3). Hàm thuần; tháng là "YYYY-MM", ngày là "YYYY-MM-DD" (giờ VN).
import { addDays, mondayOf } from "./date";
import type { Habit } from "./types";
import { daysOfMonth, monthOf, shiftMonth, type Period } from "./period";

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

/**
 * Chuỗi ngày liên tiếp: `current` tính tới hôm nay (hôm nay chưa tích thì tính tới hôm qua), `best` là dài nhất.
 * Ngày tạm nghỉ (`resting`) không được đếm nhưng cũng không làm đứt chuỗi.
 */
export function streaks(done: ReadonlySet<string>, today: string, resting: (day: string) => boolean = () => false): { current: number; best: number } {
  let current = 0;
  // Trước ngày tích đầu tiên thì không còn gì để đếm
  const days = [...done].sort();
  for (let d = done.has(today) ? today : addDays(today, -1); d >= days[0] && (done.has(d) || resting(d)); d = addDays(d, -1)) if (done.has(d)) current++;
  let best = 0;
  let run = 0;
  let next = "";
  for (const d of days) {
    while (run && next < d && resting(next)) next = addDays(next, 1);
    run = next === d ? run + 1 : 1;
    next = addDays(d, 1);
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

/** Ngày đầu tiên không cần làm của lần tạm nghỉ đang lưu ở `to`; dữ liệu cũ lưu ngày 1 của tháng = theo dõi hết tháng đó. */
export const pausedFrom = (to: string) => (isFirstOfMonth(to) ? `${shiftMonth(monthOf(to), 1)}-01` : to);

/** Ngày `day` nằm trong một lần tạm nghỉ, đã xong hay đang nghỉ. Vẫn tích được, chỉ là không tích thì không phải lỡ. */
export const isResting = (h: Habit, day: string) =>
  (h.to !== null && day >= pausedFrom(h.to)) || (h.pauses?.some((p) => p.from <= day && day < p.to) ?? false);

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

/** Số ngày cần làm trong `days` ngày: thói quen vài ngày mỗi tuần thì tính theo tỉ lệ, có ngày nào thì ít nhất là 1. */
export const daysNeeded = (h: Habit, days: number) => (h.perWeek && days ? Math.max(1, Math.round((days * h.perWeek) / 7)) : days);

/** % đã làm; thói quen vài ngày mỗi tuần làm dư thì vẫn là 100. */
const pctOf = (count: number, need: number) => (need ? Math.min(100, Math.round((count / need) * 100)) : 0);

/** Số ngày đã làm trong tuần chứa `day`. */
export function weekCount(name: string, doneByDay: Record<string, string[]>, day: string): number {
  const monday = mondayOf(day);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter((d) => doneByDay[d]?.includes(name)).length;
}

/** "Mỗi ngày", "3 ngày mỗi tuần" */
export const sayPerWeek = (perWeek: number | null | undefined) => (perWeek ? `${perWeek} ngày mỗi tuần` : "Mỗi ngày");

/** "Tập gym 3 buổi/tuần" → tên "Tập gym", 3 ngày mỗi tuần. Bảy ngày là mỗi ngày. Không nhắc tới thì giữ nguyên. */
export function readPerWeek(text: string): { name: string; perWeek: number | null | undefined } {
  const m = text.normalize("NFC").match(/^(.+?)[\s,]+([1-7])\s?(?:lần|lan|buổi|buoi|ngày|ngay)\s?(?:\/\s?|(?:mỗi|moi|một|mot|1|trong)\s|)(?:tuần|tuan)$/i);
  return m ? { name: m[1].trim(), perWeek: m[2] === "7" ? null : Number(m[2]) } : { name: text, perWeek: undefined };
}

/** Các ngày trong `days` được tính: đã qua, trong khoảng theo dõi, không rơi vào lúc tạm nghỉ (trừ khi vẫn làm); hôm nay chỉ tính khi đã làm (chưa hết ngày thì chưa phải lỡ). */
function countedDays(h: Habit, done: ReadonlySet<string>, days: readonly string[], today: string): string[] {
  const { start, end } = countedSpan(h, done);
  const rested = (d: string) => h.pauses?.some((p) => p.from <= d && d < p.to) && !done.has(d);
  return days.filter(
    (d) => (d < today || (d === today && done.has(d))) && d >= start && (end === null || d <= end) && isHabitActive(h, monthOf(d)) && !rested(d),
  );
}

const doneDays = (h: Habit, doneByDay: Record<string, string[]>) => new Set(Object.keys(doneByDay).filter((d) => doneByDay[d].includes(h.name)));

export type HabitRow = {
  habit: Habit;
  /** Các ngày đã làm trong khoảng đang xem */
  done: Set<string>;
  count: number;
  /** Số ngày cần làm tới giờ (mẫu số của %) */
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
    const tracked = daysNeeded(habit, counted.length);
    return [{ habit, done, count: done.size, tracked, pct: pctOf(done.size, tracked) }];
  });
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
  const tracked = daysNeeded(habit, counted.length);
  return tracked ? { pct: pctOf(count, tracked), count, tracked } : null;
}

/** Một cột của biểu đồ Quý, Năm. `stat` null: chưa tới, hoặc lúc đó chưa theo dõi. `now`: cột chứa hôm nay, chưa xong. */
export type Bucket = { start: string; end: string; now: boolean; stat: { pct: number; count: number; tracked: number } | null };

/** Các tuần (thứ Hai tới Chủ nhật) nằm trong kỳ; tuần nằm vắt qua hai kỳ thì cắt ở ranh giới. */
function weeksOf(period: Pick<Period, "start" | "end">): { start: string; end: string }[] {
  const weeks: { start: string; end: string }[] = [];
  for (let start = period.start; start <= period.end; ) {
    const sunday = addDays(mondayOf(start), 6);
    const end = sunday < period.end ? sunday : period.end;
    weeks.push({ start, end });
    start = addDays(end, 1);
  }
  return weeks;
}

/** Năm: 12 cột tháng. Quý: các cột tuần. */
export function buckets(habit: Habit, doneByDay: Record<string, string[]>, period: Period, today: string): Bucket[] {
  const spans = period.level === "quarter" ? weeksOf(period) : monthsOf(period).map((m) => ({ start: `${m}-01`, end: lastDayOf(m) }));
  return spans.map((s) => ({ ...s, now: s.start <= today && today <= s.end, stat: s.start > today ? null : habitPeriodPct(habit, doneByDay, s.start, s.end, today) }));
}

function monthsOf(period: Period): string[] {
  const months: string[] = [];
  for (let m = monthOf(period.start); m <= monthOf(period.end); m = shiftMonth(m, 1)) months.push(m);
  return months;
}

/**
 * Thói quen vài ngày mỗi tuần: số tuần đã làm đủ trên số tuần đã qua. Cộng dồn ngày thì tuần làm dư bù cho tuần bỏ, ra những số như
 * "46/39". Tuần này chưa đủ thì chưa tính.
 */
export function weeksMet(habit: Habit, doneByDay: Record<string, string[]>, period: Pick<Period, "start" | "end">, today: string): { met: number; weeks: number } {
  let met = 0;
  let weeks = 0;
  for (const w of weeksOf(period)) {
    if (w.start > today) break;
    const stat = habitPeriodPct(habit, doneByDay, w.start, w.end, today);
    const enough = stat !== null && stat.count >= (w.end < today ? stat.tracked : (habit.perWeek ?? 7));
    if (enough) met++;
    if (enough || (stat !== null && w.end < today)) weeks++;
  }
  return { met, weeks };
}
