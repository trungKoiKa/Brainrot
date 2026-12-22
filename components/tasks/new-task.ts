import { readQuickDate, sayDay, type QuickDate } from "@/lib/quick-date";
import { sayRepeat } from "@/lib/repeat";

/**
 * Việc mới từ một dòng chữ. Ngày viết trong câu ("thứ 6", "hạn 25/12") thành ngày làm và hạn, thắng ngày `day` của chỗ đang gõ.
 * `asIs`: người dùng chọn giữ nguyên chữ, không đọc ngày. `day` "" = để sau.
 */
export function newTask(text: string, { today, day = "", project = "", goal = "", asIs = false }: { today: string; day?: string; project?: string; goal?: string; asIs?: boolean }) {
  const read = asIs ? null : readQuickDate(text, today);
  const title = read?.title ?? text;
  const plannedOn = read?.day ?? day;
  const form = new FormData();
  form.set("title", title);
  form.set("project", project);
  form.set("plannedOn", plannedOn);
  if (read?.deadline) form.set("deadline", read.deadline);
  if (read?.repeat) form.set("repeat", read.repeat);
  if (goal) form.set("goal", goal);
  return { form, title, plannedOn, read };
}

/** "thứ Sáu 25/12, hạn 27/12"; `plannedOn` "" thì chỉ nói hạn, hoặc `later` khi chẳng có gì. */
export function sayWhen(plannedOn: string, read: QuickDate | null, today: string, later = ""): string {
  const due = read?.deadline ? `hạn ${sayDay(read.deadline, today)}` : "";
  const again = read?.repeat ? `lặp lại ${sayRepeat(read.repeat)}` : "";
  return [plannedOn ? sayDay(plannedOn, today) : due ? "" : later, due, again].filter(Boolean).join(", ");
}
