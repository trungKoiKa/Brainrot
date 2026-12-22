// Chống dò mật khẩu (SPEC.md mục 4C): khoá tạm một email sau nhiều lần đăng nhập sai trong cửa sổ trượt.
// Các hàm nhận `db` như phần còn lại của lib/db; nơi gọi tự quyết định "mở" hay "đóng" khi bảng chưa có / lỗi kết nối.

import { createHmac } from "node:crypto";
import { and, eq, gte, lt, sql } from "drizzle-orm";
import type { Db } from "./client";
import { loginAttempts } from "./schema";

export const MAX_FAILURES = 5;
export const WINDOW_MINUTES = 15;

const since = (minutes: number) => new Date(Date.now() - minutes * 60_000);

/** Số lần sai của `email` trong cửa sổ gần nhất. */
export async function recentFailures(db: Db, email: string, minutes = WINDOW_MINUTES): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)` })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.email, email), gte(loginAttempts.createdAt, since(minutes))));
  return Number(row.n);
}

export const isLocked = (failures: number) => failures >= MAX_FAILURES;

/** Ghi một lần sai; dọn luôn các bản ghi quá 1 ngày để bảng không phình. */
export async function recordFailure(db: Db, email: string): Promise<void> {
  await db.insert(loginAttempts).values({ email: email.slice(0, 200) });
  await db.delete(loginAttempts).where(lt(loginAttempts.createdAt, since(24 * 60)));
}

/** Đăng nhập đúng → xoá lịch sử sai của email đó. */
export async function clearFailures(db: Db, email: string): Promise<void> {
  await db.delete(loginAttempts).where(eq(loginAttempts.email, email));
}

// Đăng ký (SPEC.md mục 4): dùng chung bảng này, khoá là địa chỉ mạng đã băm (không lưu IP thật).
export const MAX_SIGN_UPS_PER_HOUR = 10;
export const MAX_SIGN_UPS_PER_DAY = 300;

export const signUpKey = (ip: string, secret: string) => `signup:${createHmac("sha256", secret).update(ip).digest("base64url").slice(0, 32)}`;
