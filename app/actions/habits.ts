"use server";

import { todayVN, workdayVN } from "@/lib/date";
import { isHabitActive, isPaused, MAX_HABIT_NAME, nameClash, reorder } from "@/lib/habits";
import { BAD_REQUEST, okOnly, runWrite, type OkResult } from "@/lib/db/actions-db";
import { getHabits } from "@/lib/db/data";
import { setHabitDay } from "@/lib/db/daily-logs";
import { createHabit, deleteHabit, renameHabit, restoreHabit, setHabitEnd, setHabitOrder, setHabitPerWeek, type HabitSnapshot } from "@/lib/db/habits";
import { isDay, isId } from "@/lib/ids";
import { isMonthKey, monthOf } from "@/lib/period";
import { SESSION_EXPIRED, isSignedIn } from "@/lib/session";
import type { Habit } from "@/lib/types";

export type HabitResult = OkResult;

const EXPIRED = { ok: false, error: SESSION_EXPIRED } as const;
const INVALID = { ok: false, error: BAD_REQUEST } as const;
const NOT_FOUND = "Không tìm thấy thói quen.";

/** Tích / bỏ tích một thói quen của `day`. Chỉ hôm nay và ngày đã qua; chỉ thói quen đang theo dõi trong tháng đó. */
export async function toggleHabitDayAction(day: string, habitId: string, on: boolean): Promise<HabitResult> {
  if (!(await isSignedIn())) return EXPIRED;
  if (!isDay(day) || day > todayVN()) return { ok: false, error: "Ngày không hợp lệ." };
  if (!isId(habitId) || typeof on !== "boolean") return INVALID;
  const habit = (await getHabits()).find((h) => h.id === habitId);
  if (!habit) return { ok: false, error: NOT_FOUND };
  if (!isHabitActive(habit, monthOf(day))) return { ok: false, error: "Tháng đó chưa theo dõi thói quen này." };
  return okOnly(await runWrite("toggleHabitDay", (db, userId) => setHabitDay(db, userId, day, habitId, on)));
}

/**
 * Ngày bắt đầu của thói quen thêm vào `month`: tháng này thì đúng hôm nay (không bị tính lỡ từ đầu tháng), tháng khác thì
 * ngày 1. 0:00–3:59 ngày đầu tháng, Hôm nay còn ở tháng trước (`workdayVN`) nên lấy ngày của Hôm nay.
 */
const startDay = (month: string) => [todayVN(), workdayVN()].find((d) => monthOf(d) === month) ?? `${month}-01`;

const isPerWeek = (v: unknown): v is number | null => v === null || (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 6);

const cleanName = (raw: unknown) => (typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "");
const nameError = (name: string) => (!name ? "Nhập tên thói quen." : name.length > MAX_HABIT_NAME ? `Tên tối đa ${MAX_HABIT_NAME} ký tự.` : null);
const clashError = (h: Habit) =>
  isPaused(h, todayVN()) ? `“${h.name}” đang tạm nghỉ. Bấm tên nó ở trang Thói quen rồi chọn “Theo dõi tiếp”.` : `Bạn đã có thói quen “${h.name}”.`;

/** Thêm thói quen, theo dõi từ `month` (YYYY-MM). Trả id để Hoàn tác. */
export async function addHabitAction(month: string, rawName: string, perWeek: number | null = null): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!(await isSignedIn())) return EXPIRED;
  if (!isPerWeek(perWeek)) return INVALID;
  if (!isMonthKey(month)) return { ok: false, error: "Tháng không hợp lệ." };
  const name = cleanName(rawName);
  const bad = nameError(name);
  if (bad) return { ok: false, error: bad };

  const habits = await getHabits();
  const from = startDay(month);
  const clash = nameClash(habits, name, { from, to: null });
  if (clash) return { ok: false, error: clashError(clash) };
  const order = Math.max(0, ...habits.map((h) => h.order)) + 1;
  const r = await runWrite("createHabit", (db, userId) => createHabit(db, userId, name, from, order, perWeek));
  return r.ok ? { ok: true, id: r.value } : r;
}

/** Đổi tên. Ngày đã tích lưu theo id nên giữ nguyên. */
export async function renameHabitAction(id: string, rawName: string): Promise<HabitResult> {
  if (!(await isSignedIn())) return EXPIRED;
  if (!isId(id)) return INVALID;
  const name = cleanName(rawName);
  const bad = nameError(name);
  if (bad) return { ok: false, error: bad };
  const habits = await getHabits();
  const habit = habits.find((h) => h.id === id);
  if (!habit) return { ok: false, error: NOT_FOUND };
  if (habit.name === name) return { ok: true };
  const clash = nameClash(habits, name, habit, id);
  if (clash) return { ok: false, error: clashError(clash) };
  return okOnly(await runWrite("renameHabit", (db, userId) => renameHabit(db, userId, id, name)));
}

/** Đưa thói quen `id` vào chỗ của `targetId` (thói quen liền trên / dưới trên màn hình). */
export async function reorderHabitAction(id: string, targetId: string): Promise<HabitResult> {
  if (!(await isSignedIn())) return EXPIRED;
  if (!isId(id) || !isId(targetId)) return INVALID;
  const changes = reorder(await getHabits(), id, targetId);
  if (!changes.length) return { ok: true };
  return okOnly(await runWrite("reorderHabit", (db, userId) => Promise.all(changes.map((c) => setHabitOrder(db, userId, c.id, c.order)))));
}

/** Đổi số ngày cần làm mỗi tuần (1–6), null = mỗi ngày. */
export async function setHabitPerWeekAction(id: string, perWeek: number | null): Promise<HabitResult> {
  if (!(await isSignedIn())) return EXPIRED;
  if (!isId(id) || !isPerWeek(perWeek)) return INVALID;
  return okOnly(await runWrite("setHabitPerWeek", (db, userId) => setHabitPerWeek(db, userId, id, perWeek)));
}

/** Tạm dừng từ ngày `to` (xem `pauseDay`) hoặc theo dõi tiếp (`null`). Lịch sử giữ nguyên. */
export async function setHabitEndAction(id: string, to: string | null): Promise<HabitResult> {
  if (!(await isSignedIn())) return EXPIRED;
  if (!isId(id) || !(to === null || (isDay(to) && monthOf(to) <= monthOf(todayVN())))) return INVALID;
  const habits = await getHabits();
  const habit = habits.find((h) => h.id === id);
  if (!habit) return { ok: false, error: NOT_FOUND };
  const clash = to === null ? nameClash(habits, habit.name, { from: habit.from, to }, id) : undefined;
  if (clash) return { ok: false, error: `Bạn đã có thói quen “${clash.name}” khác. Đổi tên một trong hai rồi theo dõi tiếp.` };
  return okOnly(await runWrite("setHabitEnd", (db, userId) => setHabitEnd(db, userId, id, to)));
}

/** Xoá hẳn thói quen (SPEC.md mục 5.3, Trung chốt 11/11/2026); trả ảnh chụp để Hoàn tác. */
export async function deleteHabitAction(id: string): Promise<{ ok: true; snapshot: HabitSnapshot } | { ok: false; error: string }> {
  if (!(await isSignedIn())) return EXPIRED;
  if (!isId(id)) return INVALID;
  const r = await runWrite("deleteHabit", (db, userId) => deleteHabit(db, userId, id));
  if (!r.ok) return r;
  return r.value ? { ok: true, snapshot: r.value } : { ok: false, error: NOT_FOUND };
}

/** Hoàn tác xoá thói quen: kiểm tra kỹ ảnh chụp do trình duyệt gửi lại rồi chèn vào tài khoản đang đăng nhập. */
export async function restoreHabitAction(snap: HabitSnapshot): Promise<HabitResult> {
  if (!(await isSignedIn())) return EXPIRED;
  const h = snap?.habit;
  const valid =
    h &&
    isId(h.id) &&
    typeof h.name === "string" &&
    h.name.trim().length > 0 &&
    h.name.length <= MAX_HABIT_NAME &&
    isDay(h.fromMonth) &&
    (h.toMonth === null || isDay(h.toMonth)) &&
    Number.isInteger(h.sort) &&
    isPerWeek(h.perWeek ?? null) &&
    Array.isArray(snap.days) &&
    snap.days.length <= 4000 &&
    snap.days.every(isDay) &&
    (snap.pauses === undefined ||
      (Array.isArray(snap.pauses) && snap.pauses.length <= 1000 && snap.pauses.every((p) => p && isDay(p.from) && isDay(p.to) && p.from < p.to))) &&
    Array.isArray(snap.goals) &&
    snap.goals.length <= 200 &&
    snap.goals.every((g) => g && isId(g.id) && (g.threshold === null || (Number.isInteger(g.threshold) && g.threshold >= 1 && g.threshold <= 100)));
  if (!valid) return INVALID;
  return okOnly(await runWrite("restoreHabit", (db, userId) => restoreHabit(db, userId, snap)));
}
