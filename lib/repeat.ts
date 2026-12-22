// Việc lặp lại (SPEC.md mục 5.2). Hàm thuần.
// Quy tắc lưu trong một cột chữ và tự mang ngày neo: "day", "weekdays", "week:2" (thứ Ba, đếm như getUTCDay), "month:22".
// Nhờ có neo, dời một lần sang ngày khác thì các lần sau vẫn đúng ngày cũ.
import { addDays, daysBetween } from "./date";

const WEEKDAY = ["Chủ nhật", "thứ Hai", "thứ Ba", "thứ Tư", "thứ Năm", "thứ Sáu", "thứ Bảy"];
const dow = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();
const lastOf = (day: string) => Number(addDays(`${addDays(`${day.slice(0, 7)}-28`, 4).slice(0, 7)}-01`, -1).slice(8));

export const isRepeat = (v: unknown): v is string => typeof v === "string" && /^(?:day|weekdays|week:[0-6]|month:(?:[1-9]|[12]\d|3[01]))$/.test(v);

function matches(rule: string, day: string): boolean {
  if (rule === "day") return true;
  if (rule === "weekdays") return dow(day) >= 1 && dow(day) <= 5;
  const [kind, n] = rule.split(":");
  if (kind === "week") return dow(day) === Number(n);
  // Tháng không có ngày 30, 31 thì lấy ngày cuối tháng
  return Number(day.slice(8)) === Math.min(Number(n), lastOf(day));
}

/** Lần đầu tiên rơi vào `from` hoặc sau đó. */
export function firstRepeat(rule: string, from: string): string {
  let d = from;
  for (let i = 0; i < 62 && !matches(rule, d); i++) d = addDays(d, 1);
  return d;
}

type Dated = { plannedOn: string | null; deadline: string | null };

/** Ngày của lần kế tiếp khi xong lần này vào `today`: sau cả hôm nay lẫn ngày đã xếp, các lần đã lỡ thì bỏ qua. Hạn dời theo. */
export function nextRepeat(rule: string, { plannedOn, deadline }: Dated, today: string): Dated & { on: string } {
  const base = plannedOn ?? deadline ?? today;
  const on = firstRepeat(rule, addDays(base > today ? base : today, 1));
  if (!plannedOn && deadline) return { plannedOn: null, deadline: on, on };
  return { plannedOn: on, deadline: plannedOn && deadline ? addDays(on, daysBetween(plannedOn, deadline)) : null, on };
}

/** "mỗi thứ Ba", "ngày 22 mỗi tháng" */
export function sayRepeat(rule: string): string {
  if (rule === "day") return "mỗi ngày";
  if (rule === "weekdays") return "thứ Hai tới thứ Sáu";
  const [kind, n] = rule.split(":");
  if (kind === "week") return `mỗi ${WEEKDAY[Number(n)]}`;
  return n === "31" ? "cuối mỗi tháng" : `ngày ${n} mỗi tháng`;
}

export const weeklyOn = (day: string) => `week:${dow(day)}`;
export const monthlyOn = (day: string) => `month:${Number(day.slice(8))}`;

/** Các lựa chọn cho việc làm ngày `day`, cộng quy tắc đang dùng nếu nó neo vào ngày khác. */
export const repeatChoices = (day: string, current?: string | null) => [
  ...new Set(["day", "weekdays", weeklyOn(day), monthlyOn(day), ...(current ? [current] : [])]),
];
