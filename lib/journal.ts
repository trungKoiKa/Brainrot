// Nhật ký (SPEC.md mục 13.3): gom nhật ký, việc xong, thói quen và ghi chú theo ngày. Hàm thuần.
import { addDays, weekdayShort } from "./date";
import { doneHabits, isHabitActive } from "./habits";
import { MAX_NOTE_TITLE, noteDay } from "./knowledge";
import { mentionKey, splitMentions } from "./links/mentions";
import { isMonthKey, monthOf, shiftMonth } from "./period";
import type { DailyLog, Habit, Knowledge, Task } from "./types";

export type LogText = Pick<DailyLog, "done" | "dropped" | "learned">;
/** Một thứ gắn với ngày: việc xong hôm đó, thói quen đã làm, ghi chú học hôm đó. */
export type DayItem = { kind: "task" | "habit" | "note"; id: string; title: string };
export type JournalDay = { type: "day"; day: string; log: LogText | null; items: DayItem[] };
export type JournalGap = { type: "gap"; from: string; to: string; days: string[] };
export type JournalEntry = JournalDay | JournalGap;

/** Daily Log có chữ hay không: tích thói quen cũng tạo một dòng Daily Log rỗng, dòng đó không phải là "đã ghi". */
export const isWritten = (log: LogText) => Boolean(log.done.trim() || log.dropped.trim() || log.learned.trim());

/**
 * Các ngày từ `to` lùi về `from`. Ngày không có gì thì gom với các ngày trống liền kề thành một "gap";
 * ngày trong `always` (hôm nay) luôn đứng riêng để còn chỗ ghi.
 */
export function buildJournal(input: {
  from: string;
  to: string;
  logs: readonly DailyLog[];
  tasks: readonly Pick<Task, "id" | "title" | "doneOn">[];
  habits: readonly Habit[];
  notes: readonly Pick<Knowledge, "id" | "title" | "learnedOn" | "createdTime">[];
  always?: string;
}): JournalEntry[] {
  const { from, to, always } = input;
  const items = new Map<string, DayItem[]>();
  const add = (day: string | null, item: DayItem) => {
    if (day && day >= from && day <= to) items.set(day, [...(items.get(day) ?? []), item]);
  };
  const logs = new Map<string, LogText>();
  for (const t of input.tasks) add(t.doneOn, { kind: "task", id: t.id, title: t.title });
  for (const n of input.notes) add(noteDay(n), { kind: "note", id: n.id, title: n.title });
  for (const l of input.logs) {
    if (!l.date) continue;
    if (isWritten(l)) logs.set(l.date, { done: l.done.trim(), dropped: l.dropped.trim(), learned: l.learned.trim() });
    for (const name of doneHabits(l)) {
      const same = input.habits.filter((h) => h.name === name);
      const habit = same.find((h) => isHabitActive(h, monthOf(l.date!))) ?? same[0];
      if (habit) add(l.date, { kind: "habit", id: habit.id, title: name });
    }
  }

  const entries: JournalEntry[] = [];
  for (let day = to; day >= from; day = addDays(day, -1)) {
    const log = logs.get(day) ?? null;
    const list = items.get(day) ?? [];
    const last = entries[entries.length - 1];
    if (log || list.length || day === always) entries.push({ type: "day", day, log, items: list });
    else if (last?.type === "gap") {
      last.from = day;
      last.days.push(day);
    } else entries.push({ type: "gap", from: day, to: day, days: [day] });
  }
  return entries;
}

/**
 * Tháng cũ nhất đang hiện: `?month=` nếu hợp lệ, không thì tháng này (nửa đầu tháng thì cả tháng trước, để luôn có ít
 * nhất hai tuần). Không lùi quá tháng có dữ liệu đầu tiên.
 */
export function oldestMonth(param: unknown, today: string, first: string | null): string {
  const now = monthOf(today);
  const fallback = Number(today.slice(8)) < 15 ? shiftMonth(now, -1) : now;
  const wanted = typeof param === "string" && isMonthKey(param) && param <= now ? param : fallback;
  const floor = first && monthOf(first) < now ? monthOf(first) : now;
  return wanted < floor ? floor : wanted;
}

/** Ngày đầu tiên có dữ liệu (để biết còn tháng cũ hơn hay không). */
export function firstDay(logs: readonly DailyLog[], tasks: readonly Pick<Task, "doneOn">[], notes: readonly Pick<Knowledge, "learnedOn" | "createdTime">[]): string | null {
  const days = [...logs.map((l) => l.date), ...tasks.map((t) => t.doneOn), ...notes.map(noteDay)].filter((d): d is string => Boolean(d));
  return days.length ? days.reduce((a, b) => (b < a ? b : a)) : null;
}

/**
 * Một dòng "Học được" thành ghi chú: bỏ gạch đầu dòng và ngoặc `[[ ]]` ở tên; dòng quá dài thì cắt ở khoảng trắng,
 * nguyên văn để ở Tóm tắt. Dòng có nhắc mục khác cũng giữ nguyên văn, để liên kết không mất.
 */
export function noteFromLine(line: string): { title: string; summary: string } {
  const text = line.trim().replace(/^[-*•]\s+/, "");
  const parts = splitMentions(text);
  const plain = parts.map((p) => p.mention ?? p.text).join("").replace(/\s+/g, " ").trim();
  if (plain.length <= MAX_NOTE_TITLE) return { title: plain, summary: parts.some((p) => p.mention !== undefined) ? text : "" };
  const cut = plain.slice(0, MAX_NOTE_TITLE - 1);
  return { title: `${cut.slice(0, cut.lastIndexOf(" ") > 80 ? cut.lastIndexOf(" ") : undefined)}…`, summary: text };
}

/** Các dòng "Học được", kèm ghi chú đã có cùng tên (nếu có). `notes`: tên đã chuẩn hoá → id. */
export function learnedLines(learned: string, notes: Record<string, string>) {
  return learned
    .split("\n")
    .filter((l) => l.trim())
    .map((line) => ({ line, noteId: notes[mentionKey(noteFromLine(line).title)] ?? null }));
}

const WEEKDAY: Record<string, string> = { T2: "Thứ Hai", T3: "Thứ Ba", T4: "Thứ Tư", T5: "Thứ Năm", T6: "Thứ Sáu", T7: "Thứ Bảy", CN: "Chủ nhật" };

/** "Thứ Hai" … "Chủ nhật" */
export const weekdayName = (day: string) => WEEKDAY[weekdayShort(day)];

/** "Hôm nay", "Hôm qua" hoặc tên thứ. */
export const dayName = (day: string, today: string) =>
  day === today ? "Hôm nay" : day === addDays(today, -1) ? "Hôm qua" : weekdayName(day);

/** "Xong 3 việc, 2 thói quen, 1 ghi chú"; ngày không có gì thì chuỗi rỗng. */
export function daySummary(items: readonly Pick<DayItem, "kind">[]): string {
  const n = (kind: DayItem["kind"]) => items.filter((i) => i.kind === kind).length;
  const [tasks, habits, notes] = [n("task"), n("habit"), n("note")];
  const text = [tasks && `xong ${tasks} việc`, habits && `${habits} thói quen`, notes && `${notes} ghi chú`].filter(Boolean).join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
