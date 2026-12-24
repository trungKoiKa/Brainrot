// Ghi các thao tác làm lúc mất mạng (SPEC.md mục 5.5). Mỗi thao tác gửi lại lần nữa cũng ra cùng kết quả.
import { and, eq } from "drizzle-orm";
import { todayVN, workdayVN } from "@/lib/date";
import { isHabitActive } from "@/lib/habits";
import { monthOf } from "@/lib/period";
import { readFields, type Op } from "@/lib/sync";
import type { Db } from "./client";
import { setHabitDay } from "./daily-logs";
import { listHabits } from "./habits";
import { tasks } from "./schema";
import { createTask, GOAL_GONE, markTaskDone, ownTask, reopenTask } from "./tasks";

/** Trả câu báo khi thao tác không còn làm được nữa (mục đã xoá ở máy khác), null khi xong. Lỗi database thì ném ra để gửi lại sau. */
export async function applyOp(db: Db, userId: string, op: Op): Promise<string | null> {
  if (op.k === "add") {
    const data = readFields(op.fields);
    if (!data) return "Có một việc thêm lúc mất mạng không lưu được.";
    try {
      await createTask(db, userId, { ...data, id: op.id });
    } catch (e) {
      // Mục tiêu đã xoá ở máy khác: vẫn giữ việc người dùng đã gõ
      if (!(e instanceof Error) || e.message !== GOAL_GONE) throw e;
      await createTask(db, userId, { ...data, goalId: null, id: op.id });
    }
    return null;
  }
  if (op.k === "drop") {
    await db.delete(tasks).where(ownTask(userId, op.id));
    return null;
  }
  // Đồng hồ của máy có thể chạy nhanh: không ghi ngày chưa tới
  const today = op.k === "habit" ? todayVN() : workdayVN(); // màn Thói quen đổi ngày lúc 0:00, việc thì 4:00
  const day = op.day > today ? today : op.day;
  if (op.k === "tick") {
    const [t] = await db.select({ status: tasks.status }).from(tasks).where(and(eq(tasks.id, op.id), eq(tasks.userId, userId)));
    if (!t) return `“${op.title}” đã bị xoá ở máy khác nên không ghi được là đã xong hay chưa.`;
    if (op.on && t.status !== "Xong") await markTaskDone(db, userId, op.id, day);
    if (!op.on && t.status === "Xong") await reopenTask(db, userId, op.id, op.status);
    return null;
  }
  const habit = (await listHabits(db, userId)).find((h) => h.id === op.id);
  if (!habit) return `Thói quen “${op.name}” đã bị xoá ở máy khác nên không ghi được.`;
  if (!isHabitActive(habit, monthOf(day))) return `“${habit.name}” không theo dõi trong tháng đó nên không ghi được.`;
  await setHabitDay(db, userId, day, op.id, op.on);
  return null;
}
