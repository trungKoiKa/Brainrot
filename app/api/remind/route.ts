import { apiJson, withUser } from "@/lib/api";
import { mondayOf, workdayVN } from "@/lib/date";
import { listDailyLogsBetween } from "@/lib/db/daily-logs";
import { listHabits } from "@/lib/db/habits";
import { listTasks } from "@/lib/db/tasks";
import { doneHabits } from "@/lib/habits";
import { reminder } from "@/lib/remind";

/** Nội dung thông báo cho người đang đăng nhập trên máy này; public/sw.js hỏi lúc nhận được tín hiệu nhắc. */
export async function GET() {
  return withUser("GET /api/remind", async (db, userId) => {
    const today = workdayVN();
    const [tasks, habits, logs] = await Promise.all([listTasks(db, userId, { doneSince: today }), listHabits(db, userId), listDailyLogsBetween(db, userId, mondayOf(today), today)]);
    return apiJson(reminder({ today, tasks, habits, doneByDay: Object.fromEntries(logs.flatMap((l) => (l.date ? [[l.date, doneHabits(l)]] : []))) }));
  });
}
