// Daily Log, thói quen đã tích theo ngày và ý tưởng ghi nhanh (Today, SPEC.md mục 5.1): đọc + ghi, lọc theo `userId`.

import { and, asc, desc, eq, gte, lte, inArray } from "drizzle-orm";
import type { Db } from "./client";
import { dailyLogs, habitDays, habits } from "./schema";
import type { DailyLog } from "@/lib/types";
import { LEGACY_EXERCISE } from "@/lib/habits";
import { mergeFields } from "@/lib/merge-text";
import type { DailyLogInput } from "@/lib/quick-capture";

/** Daily Log kèm tên các thói quen đã làm (từ habit_days) — cùng dạng `DailyLog` như thời Notion. */
async function withHabits(db: Db, userId: string, logs: (typeof dailyLogs.$inferSelect)[]): Promise<DailyLog[]> {
  if (!logs.length) return [];
  const days = logs.map((l) => l.day);
  const rows = await db
    .select({ day: habitDays.day, name: habits.name })
    .from(habitDays)
    .innerJoin(habits, eq(habitDays.habitId, habits.id))
    .where(and(eq(habits.userId, userId), inArray(habitDays.day, days)))
    .orderBy(asc(habits.sort), asc(habits.name));
  const namesOf = new Map<string, string[]>();
  for (const r of rows) namesOf.set(r.day, [...(namesOf.get(r.day) ?? []), r.name]);
  return logs.map((l) => ({
    id: l.id,
    title: l.day,
    date: l.day,
    done: l.done,
    dropped: l.dropped,
    learned: l.learned,
    tomorrowTop3: "", // đã thay bằng "Ngày mai làm" (Ngày làm của task), SPEC.md mục 3
    exercised: l.exercised,
    habits: namesOf.get(l.day) ?? [],
  }));
}

/** `limit` ngày gần nhất có Daily Log (mới trước). */
export async function listRecentDailyLogs(db: Db, userId: string, limit = 7): Promise<DailyLog[]> {
  const rows = await db.select().from(dailyLogs).where(eq(dailyLogs.userId, userId)).orderBy(desc(dailyLogs.day)).limit(limit);
  return withHabits(db, userId, rows);
}

/** Mọi ngày có Daily Log, mới nhất trước (Journal, "Được nhắc trong"). */
export async function listAllDailyLogs(db: Db, userId: string): Promise<DailyLog[]> {
  const rows = await db.select().from(dailyLogs).where(eq(dailyLogs.userId, userId)).orderBy(desc(dailyLogs.day));
  return withHabits(db, userId, rows);
}

/** Từ `start` đến `end`, gồm cả hai đầu. */
export async function listDailyLogsBetween(db: Db, userId: string, start: string, end: string): Promise<DailyLog[]> {
  const rows = await db
    .select()
    .from(dailyLogs)
    .where(and(eq(dailyLogs.userId, userId), gte(dailyLogs.day, start), lte(dailyLogs.day, end)))
    .orderBy(asc(dailyLogs.day));
  return withHabits(db, userId, rows);
}

const LOG_KEYS = ["done", "dropped", "learned"] as const;
export type LogFields = Record<(typeof LOG_KEYS)[number], string>;

/**
 * Lưu nhật ký một ngày, mỗi ngày một dòng (SPEC.md mục 3). `base` là bản người viết đang nhìn lúc bắt đầu gõ: máy khác đã lưu
 * chữ khác trong lúc đó thì ghép, không đè (`lib/merge-text.ts`). Trả bản đang nằm trong database.
 */
export async function saveDailyLog(db: Db, userId: string, day: string, input: DailyLogInput & { /** Ô "Tập thể dục" cũ */ exercised?: boolean | null }, base?: LogFields): Promise<LogFields> {
  const own = and(eq(dailyLogs.userId, userId), eq(dailyLogs.day, day));
  const extra = typeof input.exercised === "boolean" && { exercised: input.exercised };
  await db.insert(dailyLogs).values({ userId, day }).onConflictDoNothing();
  for (let tries = 0; tries < 5; tries++) {
    const [now] = await db.select({ done: dailyLogs.done, dropped: dailyLogs.dropped, learned: dailyLogs.learned }).from(dailyLogs).where(own);
    if (!now) break;
    const next = mergeFields(LOG_KEYS, base ?? now, input, now);
    // Chỉ ghi khi bản vừa đọc còn nguyên; có máy khác chen vào thì đọc và ghép lại
    const [saved] = await db
      .update(dailyLogs)
      .set({ ...next, ...extra })
      .where(and(own, ...LOG_KEYS.map((k) => eq(dailyLogs[k], now[k]))))
      .returning({ done: dailyLogs.done, dropped: dailyLogs.dropped, learned: dailyLogs.learned });
    if (saved) return saved;
  }
  throw new Error("Nhật ký đang được sửa ở nơi khác");
}

/**
 * Tích / bỏ tích **một** thói quen của một ngày. Chỉ ghi đúng thay đổi vừa bấm, nên màn đang mở bản cũ không xoá mất các
 * lần tích ở màn khác. Thói quen không phải của `userId` → lỗi.
 */
export async function setHabitDay(db: Db, userId: string, day: string, habitId: string, on: boolean): Promise<void> {
  const [h] = await db.select({ name: habits.name }).from(habits).where(and(eq(habits.id, habitId), eq(habits.userId, userId)));
  if (!h) throw new Error("Không tìm thấy thói quen");
  if (on) {
    await db.insert(dailyLogs).values({ userId, day }).onConflictDoNothing(); // ngày có thói quen cũng là một ngày có Daily Log
    await db.insert(habitDays).values({ habitId, day }).onConflictDoNothing();
  } else {
    await db.delete(habitDays).where(and(eq(habitDays.habitId, habitId), eq(habitDays.day, day)));
  }
  // Checkbox "Tập thể dục" cũ không còn là nguồn thứ hai: đã bấm thói quen cùng tên thì chỉ tin thói quen đó
  if (h.name === LEGACY_EXERCISE) await db.update(dailyLogs).set({ exercised: false }).where(and(eq(dailyLogs.userId, userId), eq(dailyLogs.day, day)));
}
