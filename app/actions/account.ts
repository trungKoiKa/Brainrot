"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE } from "@/lib/auth";
import { BAD_REQUEST, UserError, runWrite } from "@/lib/db/actions-db";
import type { Db } from "@/lib/db/client";
import { deleteUser, getPasswordHash, getProfileRow, getUserEmail, setPasswordHash, updateProfile } from "@/lib/db/account";
import { MAX_FAILURES, WINDOW_MINUTES, clearFailures, takeTurn } from "@/lib/db/login-throttle";
import { MAX_PROJECT_NAME, createProject, deleteProject, renameProject } from "@/lib/db/projects";
import { isDay, isId } from "@/lib/ids";
import { hashPassword, verifyPassword } from "@/lib/password";
import { recoveryCode } from "@/lib/recovery";
import { SESSION_EXPIRED, isSignedIn, startSession } from "@/lib/session";
import { passwordProblem } from "@/lib/sign-up";

/** `code`: mã lấy lại mật khẩu, chỉ trả về ngay sau khi người dùng nhập đúng mật khẩu */
export type AccountState = { ok?: boolean; message?: string; code?: string };

const MAX_NAME = 60;
const MAX_LABEL = 40;
const EXPIRED: AccountState = { ok: false, message: SESSION_EXPIRED };

/** Hỏi lại mật khẩu trước việc hệ trọng, trả hash đang lưu. Có giới hạn lượt: người mượn máy đang mở sẵn không dò được mật khẩu ở đây. */
async function checkPassword(db: Db, userId: string, password: string, wrong: string): Promise<string> {
  const key = `reauth:${userId}`;
  if (!(await takeTurn(db, key, MAX_FAILURES))) throw new UserError(`Bạn đã nhập sai nhiều lần. Thử lại sau ${WINDOW_MINUTES} phút.`);
  const hash = await getPasswordHash(db, userId);
  if (!hash || !(await verifyPassword(password, hash))) {
    await new Promise((r) => setTimeout(r, 800));
    throw new UserError(wrong);
  }
  await clearFailures(db, key);
  return hash;
}

/** runWrite rồi đổi sang dạng `{ ok, message }` mà các form Cài đặt dùng. */
async function write(name: string, fn: (db: Db, userId: string) => Promise<unknown>, ok: string, known?: Record<string, string>): Promise<AccountState> {
  const r = await runWrite(name, fn, known);
  return r.ok ? { ok: true, message: ok } : { ok: false, message: r.error };
}

/** Đăng xuất: xoá cookie phiên rồi về trang đăng nhập. */
export async function logoutAction(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login?out=1"); // trang đăng nhập hiện "Đã đăng xuất." (rà soát A2)
}

/** Tên hiển thị; form không gửi ngày đếm ngược nên giữ nguyên giá trị đang có. */
export async function updateProfileAction(_prev: AccountState, form: FormData): Promise<AccountState> {
  if (!(await isSignedIn())) return EXPIRED;
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
  if (!name) return { ok: false, message: "Nhập tên của bạn." };
  if (name.length > MAX_NAME) return { ok: false, message: `Tên tối đa ${MAX_NAME} ký tự.` };
  return write(
    "updateProfile",
    async (db, userId) => {
      const old = await getProfileRow(db, userId);
      await updateProfile(db, userId, { name, targetDate: old?.targetDate ?? null, targetLabel: old?.targetLabel ?? "" });
    },
    "Đã lưu.",
  );
}

/** Ngày cần đếm ngược + tên của ngày đó, hiện ở đầu trang Hôm nay. Để trống = không hiện. */
export async function updateCountdownAction(_prev: AccountState, form: FormData): Promise<AccountState> {
  if (!(await isSignedIn())) return EXPIRED;
  const date = String(form.get("targetDate") ?? "").trim();
  const label = String(form.get("targetLabel") ?? "").trim().replace(/\s+/g, " ");
  if (label.length > MAX_LABEL) return { ok: false, message: `Tên tối đa ${MAX_LABEL} ký tự.` };
  if (label && !date) return { ok: false, message: "Chọn ngày trước đã." };
  if (date && !isDay(date)) return { ok: false, message: "Ngày chưa đúng, chọn lại nhé." };
  return write(
    "updateCountdown",
    async (db, userId) => {
      const old = await getProfileRow(db, userId);
      await updateProfile(db, userId, { name: old?.name ?? "", targetDate: date || null, targetLabel: label });
    },
    "Đã lưu.",
  );
}

/**
 * Đổi mật khẩu: phải nhập đúng mật khẩu hiện tại; mật khẩu mới ≥ 8 ký tự và khác mật khẩu cũ.
 * Mọi máy khác bị đăng xuất; máy này nhận cookie mới nên ở lại.
 */
export async function changePasswordAction(_prev: AccountState, form: FormData): Promise<AccountState> {
  if (!(await isSignedIn())) return EXPIRED;
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (next !== confirm) return { ok: false, message: "Hai lần nhập mật khẩu mới không khớp." };
  if (next === current) return { ok: false, message: "Mật khẩu mới phải khác mật khẩu hiện tại." };
  let code: string | undefined;
  const result = await write(
    "changePassword",
    async (db, userId) => {
      const problem = passwordProblem(next, (await getUserEmail(db, userId)) ?? "");
      if (problem) throw new UserError(problem);
      await checkPassword(db, userId, current, "Mật khẩu hiện tại không đúng.");
      const hash = await hashPassword(next);
      await setPasswordHash(db, userId, hash);
      await startSession(userId, hash); // trước refreshData() của runWrite: trang vẽ lại phải thấy cookie mới
      code = recoveryCode(userId, hash);
    },
    "Đã đổi mật khẩu. Các máy khác đã bị đăng xuất. Lưu lại mã mới này, mã cũ không dùng được nữa.",
  );
  return result.ok ? { ...result, code } : result;
}

/** Xem mã lấy lại mật khẩu: phải nhập lại mật khẩu, nên người mượn máy đang mở sẵn không lấy được. */
export async function showRecoveryCodeAction(_prev: AccountState, form: FormData): Promise<AccountState> {
  if (!(await isSignedIn())) return EXPIRED;
  let code: string | undefined;
  const result = await write(
    "showRecoveryCode",
    async (db, userId) => {
      const hash = await checkPassword(db, userId, String(form.get("password") ?? ""), "Mật khẩu không đúng.");
      code = recoveryCode(userId, hash);
    },
    "",
  );
  return result.ok ? { ok: true, code } : result;
}

// ---------- Dự án (SPEC.md mục 4B) ----------

const PROJECT_ERRORS = {
  "Đã có dự án tên này": "Đã có dự án tên này.",
  "Không tìm thấy dự án": "Dự án này không còn nữa.",
  "Dự án còn việc": "Dự án này còn việc. Chuyển hoặc xoá các việc đó trước.",
};

function cleanProjectName(raw: unknown): string | { error: string } {
  const name = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (!name) return { error: "Nhập tên dự án." };
  if (name.length > MAX_PROJECT_NAME) return { error: `Tên dự án tối đa ${MAX_PROJECT_NAME} ký tự.` };
  return name;
}

export async function createProjectAction(_prev: AccountState, form: FormData): Promise<AccountState> {
  if (!(await isSignedIn())) return EXPIRED;
  const name = cleanProjectName(form.get("name"));
  if (typeof name !== "string") return { ok: false, message: name.error };
  return write("createProject", (db, userId) => createProject(db, userId, name), `Đã thêm “${name}”.`, PROJECT_ERRORS);
}

export async function renameProjectAction(id: string, rawName: string): Promise<AccountState> {
  if (!(await isSignedIn())) return EXPIRED;
  if (!isId(id)) return { ok: false, message: BAD_REQUEST };
  const name = cleanProjectName(rawName);
  if (typeof name !== "string") return { ok: false, message: name.error };
  return write("renameProject", (db, userId) => renameProject(db, userId, id, name), "Đã đổi tên.", PROJECT_ERRORS);
}

export async function deleteProjectAction(id: string): Promise<AccountState> {
  if (!(await isSignedIn())) return EXPIRED;
  if (!isId(id)) return { ok: false, message: BAD_REQUEST };
  return write("deleteProject", (db, userId) => deleteProject(db, userId, id), "Đã xoá dự án.", PROJECT_ERRORS);
}

/**
 * Xoá tài khoản + toàn bộ dữ liệu (SPEC.md mục 4C): phải gõ lại đúng email và nhập mật khẩu hiện tại.
 * Không hoàn tác được. Xong thì xoá cookie, về trang đăng nhập.
 */
export async function deleteAccountAction(_prev: AccountState, form: FormData): Promise<AccountState> {
  if (!(await isSignedIn())) return EXPIRED;
  const typed = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const result = await write(
    "deleteAccount",
    async (db, userId) => {
      const email = (await getUserEmail(db, userId))?.toLowerCase() ?? null;
      if (!email || typed !== email) throw new UserError("Email gõ lại không khớp với tài khoản.");
      await checkPassword(db, userId, password, "Mật khẩu không đúng.");
      await deleteUser(db, userId);
    },
    "",
  );
  if (!result.ok) return result;
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login?out=xoa");
}
