"use server";

import { hourVN, todayVN } from "@/lib/date";
import { BAD_REQUEST, okOnly, runWrite, type OkResult } from "@/lib/db/actions-db";
import { getDb } from "@/lib/db/client";
import { TOO_MANY_DEVICES, deviceHour, removeDevice, saveDevice } from "@/lib/db/push";
import { isPushEndpoint } from "@/lib/push";
import { isHour } from "@/lib/reminder";
import { SESSION_EXPIRED, getUserId, isSignedIn } from "@/lib/session";

/** Bật nhắc trên máy này hoặc đổi giờ. */
export async function saveReminderAction(endpoint: string, hour: number): Promise<OkResult> {
  if (!(await isSignedIn())) return { ok: false, error: SESSION_EXPIRED };
  if (!isPushEndpoint(endpoint)) return { ok: false, error: "Trình duyệt này chưa dùng được thông báo. Bạn thêm vào Lịch nhé." };
  if (!isHour(hour)) return { ok: false, error: BAD_REQUEST };
  return okOnly(
    await runWrite("saveReminder", (db, userId) => saveDevice(db, userId, endpoint, hour, { day: todayVN(), hour: hourVN() }), {
      [TOO_MANY_DEVICES]: "Bạn đã bật nhắc ở quá nhiều máy. Tắt bớt một máy trước nhé.",
    }),
  );
}

export async function stopReminderAction(endpoint: string): Promise<OkResult> {
  if (!(await isSignedIn())) return { ok: false, error: SESSION_EXPIRED };
  if (!isPushEndpoint(endpoint)) return { ok: false, error: BAD_REQUEST };
  return okOnly(await runWrite("stopReminder", (db, userId) => removeDevice(db, userId, endpoint)));
}

/** Giờ nhắc của máy này, null nếu chưa bật. */
export async function reminderHourAction(endpoint: string): Promise<{ hour: number | null }> {
  const userId = await getUserId();
  if (!userId || !isPushEndpoint(endpoint)) return { hour: null };
  try {
    return { hour: await deviceHour(getDb(), userId, endpoint) };
  } catch (e) {
    console.error("reminderHour failed:", e instanceof Error ? e.message : e);
    return { hour: null };
  }
}
