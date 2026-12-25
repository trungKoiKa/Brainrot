// Thói quen (Goal, SPEC.md mục 5.3): đọc + ghi, lọc theo `userId`.

import { and, asc, eq, gte, inArray, isNull } from "drizzle-orm";
import type { Db } from "./client";
import { followRename } from "./mentions";
import { checkRoom } from "./quota";
import { dailyLogs, goals, habitDays, habitPauses, habits } from "./schema";
import { todayVN } from "@/lib/date";
import { LEGACY_EXERCISE, pausedFrom } from "@/lib/habits";
import { monthOf } from "@/lib/period";
import type { Habit } from "@/lib/types";

export async function listHabits(db: Db, userId: string): Promise<Habit[]> {
  const [rows, rests] = await Promise.all([
    db.select().from(habits).where(eq(habits.userId, userId)).orderBy(asc(habits.sort), asc(habits.name)),
    db
      .select({ habitId: habitPauses.habitId, from: habitPauses.fromDay, to: habitPauses.toDay })
      .from(habitPauses)
      .innerJoin(habits, eq(habitPauses.habitId, habits.id))
      .where(eq(habits.userId, userId))
      .orderBy(asc(habitPauses.fromDay)),
  ]);
  return rows.map((h) => {
    const pauses = rests.filter((p) => p.habitId === h.id).map(({ from, to }) => ({ from, to }));
    return { id: h.id, name: h.name, from: h.fromMonth, to: h.toMonth, order: h.sort, perWeek: h.perWeek, ...(pauses.length && { pauses }) };
  });
}

/** Ảnh chụp một thói quen trước khi xoá — đủ để Hoàn tác (SPEC.md mục 3, Trung chốt 11/11/2026). */
export type HabitSnapshot = {
  habit: { id: string; name: string; fromMonth: string; toMonth: string | null; sort: number; perWeek?: number | null };
  days: string[];
  /** Các lần tạm nghỉ đã xong; trang mở từ bản cũ gửi lên thì không có */
  pauses?: { from: string; to: string }[];
  goals: { id: string; threshold: number | null }[];
};

/**
 * Xoá hẳn thói quen của đúng user: các ngày đã tích và các lần tạm nghỉ xoá theo (cascade), mục tiêu đang gắn bị gỡ liên kết.
 * Trả ảnh chụp để Hoàn tác; không tìm thấy (hoặc của người khác) → null.
 */
export async function deleteHabit(db: Db, userId: string, id: string): Promise<HabitSnapshot | null> {
  // Các truy vấn đọc chạy song song (mỗi lượt đi về Neon tốn vài trăm ms); ngày đã tích chỉ dùng khi
  // thói quen đúng là của userId, không thì bỏ kết quả và trả null.
  const [[h], days, pauses, linked] = await Promise.all([
    db
      .select({ id: habits.id, name: habits.name, fromMonth: habits.fromMonth, toMonth: habits.toMonth, sort: habits.sort, perWeek: habits.perWeek })
      .from(habits)
      .where(and(eq(habits.id, id), eq(habits.userId, userId))),
    db.select({ day: habitDays.day }).from(habitDays).where(eq(habitDays.habitId, id)),
    db.select({ from: habitPauses.fromDay, to: habitPauses.toDay }).from(habitPauses).where(eq(habitPauses.habitId, id)),
    db
      .select({ id: goals.id, threshold: goals.threshold })
      .from(goals)
      .where(and(eq(goals.userId, userId), eq(goals.habitId, id))),
  ]);
  if (!h) return null;
  await db.delete(habits).where(and(eq(habits.id, id), eq(habits.userId, userId)));
  return { habit: h, days: days.map((d) => d.day), pauses, goals: linked };
}

/**
 * Hoàn tác xoá thói quen: chèn lại đúng id, các ngày đã tích và liên kết mục tiêu. Chỉ ghi vào tài khoản `userId`;
 * mục tiêu chỉ gắn lại khi vẫn của user đó và chưa gắn thói quen khác. Chạy lại được khi lần trước đứt giữa chừng.
 */
export async function restoreHabit(db: Db, userId: string, snap: HabitSnapshot): Promise<void> {
  const { habit, days, pauses = [], goals: linked } = snap;
  const inserted = await db
    .insert(habits)
    .values({ id: habit.id, userId, name: habit.name, fromMonth: habit.fromMonth, toMonth: habit.toMonth, sort: habit.sort, perWeek: habit.perWeek ?? null })
    .onConflictDoNothing()
    .returning({ id: habits.id });
  if (!inserted.length) {
    // Lần hoàn tác trước đứt giữa chừng: thói quen đã về mà các ngày thì chưa, nên làm tiếp. Id của người khác thì thôi.
    const [mine] = await db.select({ id: habits.id }).from(habits).where(and(eq(habits.id, habit.id), eq(habits.userId, userId)));
    if (!mine) return;
  }
  if (days.length) await db.insert(habitDays).values(days.map((day) => ({ habitId: habit.id, day }))).onConflictDoNothing();
  if (pauses.length) await db.insert(habitPauses).values(pauses.map((p) => ({ habitId: habit.id, fromDay: p.from, toDay: p.to }))).onConflictDoNothing();
  for (const g of linked) {
    await db
      .update(goals)
      .set({ habitId: habit.id, threshold: g.threshold })
      .where(and(eq(goals.id, g.id), eq(goals.userId, userId), isNull(goals.habitId)));
  }
}

/** Thêm thói quen, theo dõi từ ngày `from` (dữ liệu cũ: ngày 1 của tháng). Trả id. */
export async function createHabit(db: Db, userId: string, name: string, from: string, order: number, perWeek: number | null = null): Promise<string> {
  await checkRoom(db, userId, "habit");
  const [h] = await db.insert(habits).values({ userId, name, fromMonth: from, sort: order, perWeek }).returning({ id: habits.id });
  return h.id;
}

/**
 * Đổi tên. Ngày đã tích theo id nên không mất; riêng "Tập thể dục" còn ngày cũ chỉ nằm ở checkbox của Daily Log và được
 * nhận ra bằng tên, nên chép các ngày đó sang habit_days trước khi đổi. Chỗ nhắc `[[tên cũ]]` đổi theo.
 */
export async function renameHabit(db: Db, userId: string, id: string, name: string): Promise<void> {
  const mine = and(eq(habits.id, id), eq(habits.userId, userId));
  const [h] = await db.select({ name: habits.name, from: habits.fromMonth, to: habits.toMonth }).from(habits).where(mine);
  if (!h) throw new Error("Không tìm thấy thói quen");
  if (h.name === name) return;

  let legacy: string[] = [];
  if (h.name === LEGACY_EXERCISE) {
    const rows = await db
      .select({ day: dailyLogs.day })
      .from(dailyLogs)
      .where(and(eq(dailyLogs.userId, userId), eq(dailyLogs.exercised, true)));
    legacy = rows.map((r) => r.day).filter((d) => monthOf(d) >= monthOf(h.from) && (h.to === null || monthOf(d) <= monthOf(h.to)));
    if (legacy.length) await db.insert(habitDays).values(legacy.map((day) => ({ habitId: id, day }))).onConflictDoNothing();
  }
  await db.update(habits).set({ name }).where(mine);
  // Đã chép xong mới tắt checkbox cũ, để thói quen "Tập thể dục" tạo sau này không nhận nhầm các ngày đó
  if (legacy.length) await db.update(dailyLogs).set({ exercised: false }).where(and(eq(dailyLogs.userId, userId), inArray(dailyLogs.day, legacy)));
  await followRename(db, userId, h.name, name);
}

export async function setHabitOrder(db: Db, userId: string, id: string, order: number): Promise<void> {
  await db.update(habits).set({ sort: order }).where(and(eq(habits.id, id), eq(habits.userId, userId)));
}

/** Số ngày cần làm mỗi tuần; null = mỗi ngày. Các ngày đã tích giữ nguyên. */
export async function setHabitPerWeek(db: Db, userId: string, id: string, perWeek: number | null): Promise<void> {
  await db.update(habits).set({ perWeek }).where(and(eq(habits.id, id), eq(habits.userId, userId)));
}

/**
 * Tạm dừng từ ngày `to` (dữ liệu cũ: ngày 1 = hết tháng đó); null = theo dõi tiếp, và khoảng vừa nghỉ được ghi lại để không bị
 * tính là lỡ. Đặt lại `to` cũ (Hoàn tác "Theo dõi tiếp") thì bỏ khoảng đã ghi. Ngày đã tích giữ nguyên.
 */
export async function setHabitEnd(db: Db, userId: string, id: string, to: string | null, today: string = todayVN()): Promise<void> {
  const mine = and(eq(habits.id, id), eq(habits.userId, userId));
  const [h] = await db.select({ to: habits.toMonth }).from(habits).where(mine);
  if (!h) return;
  if (to === null && h.to !== null) {
    // Ghi khoảng nghỉ trước: đứt giữa chừng thì thói quen vẫn đang nghỉ, bấm lại là xong
    const fromDay = pausedFrom(h.to);
    if (fromDay < today)
      await db
        .insert(habitPauses)
        .values({ habitId: id, fromDay, toDay: today })
        .onConflictDoUpdate({ target: [habitPauses.habitId, habitPauses.fromDay], set: { toDay: today } });
  }
  await db.update(habits).set({ toMonth: to }).where(mine);
  if (to !== null) await db.delete(habitPauses).where(and(eq(habitPauses.habitId, id), gte(habitPauses.fromDay, pausedFrom(to))));
}
