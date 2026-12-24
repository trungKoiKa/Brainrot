// Hạn mức mỗi tài khoản (SPEC.md mục 4): ai cũng tự đăng ký được mà database dùng chung thì nhỏ, nên một tài khoản không được làm đầy nó.
// Đặt cao hơn hẳn mức một người dùng thật chạm tới.

import { eq, sql } from "drizzle-orm";
import type { Db } from "./client";
import { goals, habits, knowledge, tasks } from "./schema";
import { UserError } from "./user-error";

const LIMITS = {
  task: { table: tasks, name: "việc", total: 20_000, day: 1_000 },
  note: { table: knowledge, name: "ghi chú", total: 5_000, day: 500 },
  goal: { table: goals, name: "mục tiêu", total: 5_000, day: 500 },
  habit: { table: habits, name: "thói quen", total: 200, day: null },
} as const;

/** Còn chỗ để thêm một mục nữa không; hết thì ném `UserError`. */
export async function checkRoom(db: Db, userId: string, kind: keyof typeof LIMITS): Promise<void> {
  const { table, name, total, day } = LIMITS[kind];
  const today = "createdAt" in table ? sql<number>`count(*) filter (where ${table.createdAt} > now() - interval '1 day')` : sql<number>`0`;
  const [n] = await db.select({ all: sql<number>`count(*)`, today }).from(table).where(eq(table.userId, userId));
  if (Number(n.all) >= total) throw new UserError(`Tài khoản đã có ${total.toLocaleString("vi-VN")} ${name}, xoá bớt rồi thêm tiếp nhé.`);
  if (day !== null && Number(n.today) >= day) throw new UserError(`Hôm nay đã thêm ${day.toLocaleString("vi-VN")} ${name}, mai thêm tiếp nhé.`);
}
