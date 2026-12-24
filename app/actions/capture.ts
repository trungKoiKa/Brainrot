"use server";

import { workdayVN } from "@/lib/date";
import { BAD_REQUEST, runWrite } from "@/lib/db/actions-db";
import { saveDailyLog, type LogFields } from "@/lib/db/daily-logs";
import { createIdea } from "@/lib/db/ideas";
import { isDay } from "@/lib/ids";
import { parseDailyLog, parseIdea } from "@/lib/quick-capture";
import { SESSION_EXPIRED, isSignedIn } from "@/lib/session";

export type CaptureState = { ok?: boolean; message?: string; at?: number };

/** Lưu nhật ký của ngày `day`. `base`: bản đang hiện lúc bắt đầu gõ, để ghép với chữ viết ở máy khác. Trả bản đã lưu. */
export async function saveDailyLogAction(day: string, text: LogFields, base: LogFields): Promise<{ ok: true; log: LogFields } | { ok: false; error: string }> {
  if (!(await isSignedIn())) return { ok: false, error: SESSION_EXPIRED };
  const [mine, old] = [parseDailyLog(text), parseDailyLog(base)];
  if (!isDay(day) || day > workdayVN() ) return { ok: false, error: BAD_REQUEST };
  if (!mine.ok) return mine;
  const r = await runWrite("saveDailyLog", (db, userId) => saveDailyLog(db, userId, day, mine.data, old.ok ? old.data : undefined));
  return r.ok ? { ok: true, log: r.value } : r;
}

export async function addIdeaAction(_prev: CaptureState, form: FormData): Promise<CaptureState> {
  if (!(await isSignedIn())) return { ok: false, message: SESSION_EXPIRED };
  const parsed = parseIdea(form);
  if (!parsed.ok) return { ok: false, message: parsed.error };
  const r = await runWrite("createIdea", (db, userId) => createIdea(db, userId, parsed.data));
  if (!r.ok) return { ok: false, message: r.error };
  return { ok: true, message: "Đã lưu ý tưởng.", at: Date.now() };
}
