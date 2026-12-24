"use server";

import { headers } from "next/headers";
import { createUser, newUsersToday } from "@/lib/db/account";
import { getDb, isDbConfigured } from "@/lib/db/client";
import { MAX_SIGN_UPS_PER_DAY, MAX_SIGN_UPS_PER_HOUR, MAX_SIGN_UPS_PER_NETWORK_DAY, clientIp, recentFailures, signUpKey, takeTurn } from "@/lib/db/login-throttle";
import { safeNextPath } from "@/lib/next-path";
import { hashPassword } from "@/lib/password";
import { recoveryCode } from "@/lib/recovery";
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
  /** Tạo xong: mã lấy lại mật khẩu để người dùng giữ, và trang đi tiếp */
  code?: string;
  next?: string;
};

/** Tạo tài khoản, đăng nhập luôn, đưa mã lấy lại mật khẩu (SPEC.md mục 4). */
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
  let passwordHash: string;
  try {
    const db = getDb();
    const key = signUpKey(clientIp(await headers()), secret);
    const [mine, all] = await Promise.all([recentFailures(db, key, 24 * 60), newUsersToday(db)]);
    if (mine >= MAX_SIGN_UPS_PER_NETWORK_DAY || all >= MAX_SIGN_UPS_PER_DAY) return { email, error: "Hôm nay có quá nhiều người đăng ký. Mai bạn thử lại nhé." };
    // Tính cả lần trùng email, để không dò được hàng loạt email nào đã có tài khoản
    if (!(await takeTurn(db, key, MAX_SIGN_UPS_PER_HOUR, 60))) return { email, error: "Mạng bạn đang dùng vừa có nhiều lượt đăng ký. Đợi một giờ, hoặc thử mạng khác nhé." };
    passwordHash = await hashPassword(password);
    userId = await createUser(db, { email, passwordHash });
  } catch (e) {
    console.error("signUp failed:", e instanceof Error ? e.message : e);
    return { email, error: "Chưa tạo được tài khoản, thử lại sau ít phút." };
  }
  if (!userId) return { email, taken: true, emailError: "Email này đã có tài khoản." };

  await startSession(userId, passwordHash);
  return { email, code: recoveryCode(userId, passwordHash), next: safeNextPath(form.get("next")) };
}
