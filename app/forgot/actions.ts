"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { getDb, isDbConfigured } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import { setPasswordHash } from "@/lib/db/account";
import { MAX_FAILURES_PER_NETWORK, WINDOW_MINUTES, clearLoginTurns, clientIp, loginKey, recentFailures, recordFailure, recoverKey, takeLoginTurn } from "@/lib/db/login-throttle";
import { hashPassword } from "@/lib/password";
import { cleanCode, isRecoveryCode, recoveryCode } from "@/lib/recovery";
import { startSession } from "@/lib/session";
import { cleanEmail, emailProblem, passwordProblem } from "@/lib/sign-up";

export type RecoverState = {
  emailError?: string;
  error?: string;
  passwordError?: string;
  email?: string;
  typed?: string;
  /** Đặt lại xong: mã mới, vì mã vừa dùng đã hết hiệu lực */
  code?: string;
};

/**
 * Quên mật khẩu: email + mã đã lưu + mật khẩu mới → đặt lại và đăng nhập luôn (SPEC.md mục 4). Mọi máy khác bị đăng xuất.
 * Email lạ và mã sai trả cùng một câu. Không bỏ qua khi bước đếm lượt lỗi (khác đăng nhập): thà báo thử lại sau còn hơn để dò mã.
 */
export async function recover(_prev: RecoverState, form: FormData): Promise<RecoverState> {
  const email = cleanEmail(form.get("email"));
  const typed = String(form.get("code") ?? "").slice(0, 60);
  const password = String(form.get("password") ?? "");
  const keep = { email, typed };
  const emailError = emailProblem(email);
  if (emailError) return { ...keep, emailError };
  if (!cleanCode(typed)) return { ...keep, error: "Nhập mã bạn đã lưu." };
  const passwordError = passwordProblem(password, email) ?? undefined;
  if (passwordError) return { ...keep, passwordError };

  const secret = process.env.AUTH_SECRET;
  if (!isDbConfigured() || !secret) {
    console.error("recover: thiếu biến môi trường DATABASE_URL hoặc AUTH_SECRET");
    return { ...keep, error: "Trang web chưa sẵn sàng, thử lại sau nhé." };
  }

  let code: string;
  try {
    const db = getDb();
    const ip = clientIp(await headers());
    const network = loginKey(ip, secret);
    const mine = recoverKey(email, secret);
    if ((await recentFailures(db, network)) >= MAX_FAILURES_PER_NETWORK || !(await takeLoginTurn(db, mine, ip, secret))) {
      return { ...keep, error: `Bạn đã nhập sai nhiều lần. Thử lại sau ${WINDOW_MINUTES} phút.` };
    }
    const [user] = await db.select({ id: users.id, hash: users.passwordHash }).from(users).where(eq(users.email, email));
    if (!user?.hash || !isRecoveryCode(cleanCode(typed), user.id, user.hash)) {
      await recordFailure(db, network);
      await new Promise((r) => setTimeout(r, 800));
      return { ...keep, error: "Email hoặc mã chưa đúng. Đổi mật khẩu rồi thì mã cũ không dùng được nữa." };
    }
    const hash = await hashPassword(password);
    await setPasswordHash(db, user.id, hash);
    await Promise.all([clearLoginTurns(db, mine, ip, secret), clearLoginTurns(db, email, ip, secret)]); // mở luôn khoá đăng nhập do quên mật khẩu mà gõ sai
    code = recoveryCode(user.id, hash);
    await startSession(user.id, hash);
  } catch (e) {
    console.error("recover failed:", e instanceof Error ? e.message : e);
    return { ...keep, error: "Chưa đặt lại được, thử lại sau ít phút." };
  }
  return { code, email };
}
