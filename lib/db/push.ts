// Máy bật nhắc bằng thông báo (SPEC.md mục 5.5).
import { and, eq, inArray, isNull, lt, lte, gte, or } from "drizzle-orm";
import type { Db } from "./client";
import { pushDevices } from "./schema";

export const MAX_DEVICES = 10;
export const TOO_MANY_DEVICES = "Đã bật ở quá nhiều máy";

/** Bật nhắc hoặc đổi giờ. Máy đổi người đăng nhập thì theo người mới. Giờ đã qua trong hôm nay thì bắt đầu từ mai. */
export async function saveDevice(db: Db, userId: string, endpoint: string, hour: number, now: { day: string; hour: number }): Promise<void> {
  const mine = await db.select({ endpoint: pushDevices.endpoint }).from(pushDevices).where(eq(pushDevices.userId, userId));
  if (mine.length >= MAX_DEVICES && !mine.some((m) => m.endpoint === endpoint)) throw new Error(TOO_MANY_DEVICES);
  const row = { userId, hour, sentOn: hour <= now.hour ? now.day : null };
  await db.insert(pushDevices).values({ endpoint, ...row }).onConflictDoUpdate({ target: pushDevices.endpoint, set: row });
}

/** Giờ đang đặt của máy này; null = chưa bật (hoặc là của người khác). */
export async function deviceHour(db: Db, userId: string, endpoint: string): Promise<number | null> {
  const [row] = await db.select({ hour: pushDevices.hour }).from(pushDevices).where(and(eq(pushDevices.userId, userId), eq(pushDevices.endpoint, endpoint)));
  return row?.hour ?? null;
}

export async function removeDevice(db: Db, userId: string, endpoint: string): Promise<void> {
  await db.delete(pushDevices).where(and(eq(pushDevices.userId, userId), eq(pushDevices.endpoint, endpoint)));
}

/**
 * Nhận phần việc của giờ này: đánh dấu đã nhắc rồi mới trả về, trong một câu lệnh, nên gọi hai lần cùng lúc cũng không máy nào bị nhắc
 * hai lần. Lùi tối đa một giờ, phòng khi lượt trước không chạy.
 */
export async function claimDue(db: Db, now: { day: string; hour: number }): Promise<{ id: string; endpoint: string }[]> {
  return db
    .update(pushDevices)
    .set({ sentOn: now.day })
    .where(and(lte(pushDevices.hour, now.hour), gte(pushDevices.hour, now.hour - 1), or(isNull(pushDevices.sentOn), lt(pushDevices.sentOn, now.day))))
    .returning({ id: pushDevices.id, endpoint: pushDevices.endpoint });
}

/** Bỏ các máy không còn nhận thông báo. Chỉ lượt gửi nhắc gọi, với id vừa lấy từ `claimDue`. */
export async function dropDevices(db: Db, ids: string[]): Promise<void> {
  if (ids.length) await db.delete(pushDevices).where(inArray(pushDevices.id, ids));
}
