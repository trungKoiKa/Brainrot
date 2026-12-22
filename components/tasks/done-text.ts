import { workdayVN } from "@/lib/date";
import { sayDay } from "@/lib/quick-date";
import { nextRepeat } from "@/lib/repeat";
import type { Task } from "@/lib/types";

/** Câu báo vừa xong một việc; việc lặp lại thì nói luôn lần tới là ngày nào. */
export function doneText(t: Pick<Task, "title" | "plannedOn" | "deadline" | "repeat">): string {
  const today = workdayVN();
  const next = t.repeat ? `, lần tới ${sayDay(nextRepeat(t.repeat, t, today).on, today)}` : "";
  return `Đã xong “${t.title || "(Chưa đặt tên)"}”${next}`;
}
