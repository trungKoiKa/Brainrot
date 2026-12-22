"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createUser, newUsersToday } from "@/lib/db/account";
import { getDb, isDbConfigured } from "@/lib/db/client";
import { MAX_SIGN_UPS_PER_DAY, MAX_SIGN_UPS_PER_HOUR, recentFailures, recordFailure, signUpKey } from "@/lib/db/login-throttle";
import { safeNextPath } from "@/lib/next-path";
import { hashPassword } from "@/lib/password";
import { startSession } from "@/lib/session";
import { cleanEmail, emailProblem, passwordProblem } from "@/lib/sign-up";

export type SignUpState = {
  /** Lỗi của từng ô, hiện ngay dưới ô đó */
  emailError?: string;
  passwordError?: string;
  /** Lỗi chung */
  error?: string;
  /** Email này đã có tài khoản → mời đăng nhập */
  taken?: boolean;
  email?: string;
};

/** Tạo tài khoản rồi vào thẳng app (SPEC.md mục 4). */
export async function signUp(_prev: SignUpState, form: FormData): Promise<SignUpState> {
  const email = cleanEmail(form.get("email"));
  const password = String(form.get("password") ?? "");
  const emailError = emailProblem(email) ?? undefined;
  const passwordError = passwordProblem(password, email) ?? undefined;
  if (emailError || passwordError) return { email, emailError, passwordError };

  const secret = process.env.AUTH_SECRET;
  if (!isDbConfigured() || !secret) {
    console.error("signUp: thiếu biến môi trường DATABASE_URL hoặc AUTH_SECRET");
    return { email, error: "Trang web chưa sẵn sàng, thử lại sau nhé." };
  }
  // Ô bẫy: người dùng không thấy, chỉ chương trình điền tự động mới điền
  if (String(form.get("nickname") ?? "")) return { email, error: "Chưa tạo được tài khoản, thử lại nhé." };

  let userId: string | null;
  try {
    const db = getDb();
    const h = await headers();
    const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
    const key = signUpKey(ip, secret);
    const [mine, all] = await Promise.all([recentFailures(db, key, 60), newUsersToday(db)]);
    if (mine >= MAX_SIGN_UPS_PER_HOUR || all >= MAX_SIGN_UPS_PER_DAY) return { email, error: "Đang có quá nhiều người đăng ký. Thử lại sau một giờ nhé." };
    // Tính cả lần trùng email, để không dò được hàng loạt email nào đã có tài khoản
    await recordFailure(db, key);
    userId = await createUser(db, { email, passwordHash: await hashPassword(password) });
  } catch (e) {
    console.error("signUp failed:", e instanceof Error ? e.message : e);
    return { email, error: "Chưa tạo được tài khoản, thử lại sau ít phút." };
  }
  if (!userId) return { email, taken: true, emailError: "Email này đã có tài khoản." };

  await startSession(userId);
  redirect(safeNextPath(form.get("next")));
}
