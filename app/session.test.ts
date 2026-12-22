import { createHmac } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { Db } from "@/lib/db/client";

// Hai trình duyệt cùng một tài khoản, chạy Server Action, route và proxy thật trên Postgres trong bộ nhớ.

vi.mock("server-only", () => ({}));
type Jar = Map<string, string>;
const now = vi.hoisted(() => ({ db: null as unknown, jar: new Map<string, string>(), down: false }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-real-ip": "203.0.113.7" }),
  cookies: async () => ({
    get: (name: string) => (now.jar.has(name) ? { name, value: now.jar.get(name) } : undefined),
    set: (name: string, value: string) => void now.jar.set(name, value),
    delete: (name: string) => void now.jar.delete(name),
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/db/client", () => ({
  isDbConfigured: () => true,
  getDb: () => {
    if (now.down) throw new Error("mất kết nối");
    return now.db;
  },
}));

import { changePasswordAction, deleteAccountAction, showRecoveryCodeAction, updateProfileAction } from "@/app/actions/account";
import { recover } from "@/app/forgot/actions";
import { GET as getIndex } from "@/app/api/index/route";
import { GET as sessionEnded } from "@/app/session-ended/route";
import { SESSION_COOKIE } from "@/lib/auth";
import { createUser, getProfileRow, setPasswordHash } from "@/lib/db/account";
import { createTestDb } from "@/lib/db/test-db";
import { hashPassword } from "@/lib/password";
import { SESSION_EXPIRED, requireUserId, startSession } from "@/lib/session";
import { proxy } from "@/proxy";

const SECRET = "test-secret-for-unit-tests-only-0123456789"; // chỉ dùng cho test
const OLD = "mat-khau-cu-123";
const NEW = "mat-khau-moi-456";
let db: Db;
let close: () => Promise<void>;
let n = 0;
let email: string;
let userId: string;
let laptop: Jar;
let phone: Jar;

/** Từ đây mọi request là của trình duyệt này. */
const onDevice = (jar: Jar) => void (now.jar = jar);
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
/** Nơi mà redirect() đưa tới, null nếu không chuyển trang. */
async function goesTo(run: () => Promise<unknown>): Promise<string | null> {
  try {
    await run();
    return null;
  } catch (e) {
    const digest = String((e as { digest?: string }).digest);
    if (!digest.startsWith("NEXT_REDIRECT")) throw e;
    return digest.split(";")[2];
  }
}
const viaProxy = async (path: string) => {
  const cookie = now.jar.get(SESSION_COOKIE);
  const res = await proxy(new NextRequest(`http://localhost${path}`, cookie ? { headers: { cookie: `${SESSION_COOKIE}=${cookie}` } } : {}));
  const to = res.headers.get("location");
  return to && new URL(to).pathname + new URL(to).search;
};
const changePassword = () => changePasswordAction({}, form({ current: OLD, next: NEW, confirm: NEW }));
const rename = () => updateProfileAction({}, form({ name: "Tên mới" }));

beforeAll(async () => {
  process.env.AUTH_SECRET = SECRET;
  ({ db, close } = await createTestDb());
  now.db = db;
}, 30_000);
afterAll(() => close());

beforeEach(async () => {
  now.down = false;
  email = `thu-${++n}@example.com`;
  const hash = await hashPassword(OLD);
  userId = (await createUser(db, { email, passwordHash: hash }))!;
  laptop = new Map();
  phone = new Map();
  for (const jar of [laptop, phone]) {
    onDevice(jar);
    await startSession(userId, hash);
  }
});

/** Máy đã bị thu hồi phiên: không đọc, không ghi được gì, và ra tới trang đăng nhập chứ không chạy vòng. */
async function expectSignedOut(jar: Jar, login: string) {
  onDevice(jar);
  expect(await rename()).toEqual({ ok: false, message: SESSION_EXPIRED });
  const api = await getIndex();
  expect(api.status).toBe(401);
  expect(await api.json()).toEqual({ error: SESSION_EXPIRED });
  // /login còn đẩy về /today vì chữ ký vẫn đúng → trang phải đi qua /session-ended để xoá cookie trước
  expect(await viaProxy("/login")).toBe("/today");
  expect(await goesTo(requireUserId)).toBe("/session-ended");
  expect(await viaProxy("/session-ended")).toBeNull();
  expect(await goesTo(sessionEnded)).toBe(login);
  expect(jar.has(SESSION_COOKIE)).toBe(false);
  expect(await viaProxy(login)).toBeNull();
}

describe("thu hồi phiên", () => {
  it("đổi mật khẩu: máy đang đổi ở lại, máy kia bị đăng xuất", async () => {
    onDevice(laptop);
    const before = laptop.get(SESSION_COOKIE);
    expect((await changePassword()).ok).toBe(true);
    expect(laptop.get(SESSION_COOKIE)).not.toBe(before);
    expect(await requireUserId()).toBe(userId);
    expect((await rename()).ok).toBe(true);
    await expectSignedOut(phone, "/login?out=doi");
  });

  it("sai mật khẩu hiện tại: không máy nào bị đăng xuất", async () => {
    onDevice(laptop);
    expect((await changePasswordAction({}, form({ current: "sai-mat-khau", next: NEW, confirm: NEW }))).ok).toBe(false);
    for (const jar of [laptop, phone]) {
      onDevice(jar);
      expect(await requireUserId()).toBe(userId);
    }
  });

  it("xoá tài khoản: cả hai máy về trang đăng nhập", async () => {
    onDevice(laptop);
    expect(await goesTo(() => deleteAccountAction({}, form({ email, password: OLD })))).toBe("/login?out=xoa");
    expect(laptop.has(SESSION_COOKIE)).toBe(false);
    expect(await getProfileRow(db, userId)).toBeNull();
    await expectSignedOut(phone, "/login?out=xoa");
  });

  it("cookie kiểu cũ: vẫn vào được, tới khi mật khẩu đổi", async () => {
    await setPasswordHash(db, userId, (await hashPassword(OLD)).replace(/\$2$/, "")); // hash đặt trước bản này
    const payload = `${userId}.${Date.now() + 864e5}`;
    const token = `${payload}.${createHmac("sha256", SECRET).update(payload).digest("base64url")}`;
    for (const jar of [laptop, phone]) jar.set(SESSION_COOKIE, token);
    onDevice(laptop);
    expect(await requireUserId()).toBe(userId);
    expect((await changePassword()).ok).toBe(true);
    expect(await requireUserId()).toBe(userId);
    await expectSignedOut(phone, "/login?out=doi");
  });

  it("cookie giả: proxy chặn, route không đọc được gì, /session-ended về /login", async () => {
    const fake: Jar = new Map([[SESSION_COOKIE, `${userId}.${Date.now() + 864e5}.${"A".repeat(22)}.${"A".repeat(43)}`]]);
    onDevice(fake);
    expect(await viaProxy("/tasks")).toBe("/login?next=%2Ftasks");
    expect(await rename()).toEqual({ ok: false, message: SESSION_EXPIRED });
    expect((await getIndex()).status).toBe(401);
    expect(await goesTo(sessionEnded)).toBe("/login");
    expect(fake.has(SESSION_COOKIE)).toBe(false);
  });

  it("/session-ended không đăng xuất phiên còn tốt, kể cả khi database lỗi", async () => {
    onDevice(laptop);
    expect(await goesTo(sessionEnded)).toBe("/today");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    now.down = true;
    expect(await goesTo(sessionEnded)).toBe("/today");
    expect((await getIndex()).status).toBe(500);
    await expect(requireUserId()).rejects.toThrow("mất kết nối");
    expect(laptop.has(SESSION_COOKIE)).toBe(true);
    log.mockRestore();
  });
});

describe("quên mật khẩu", () => {
  const FORGOT = "mat-khau-dat-lai-789";
  const myCode = async () => (await showRecoveryCodeAction({}, form({ password: OLD }))).code ?? "";
  const use = (code: string, password = FORGOT, who = email) => recover({}, form({ email: who, code, password }));

  it("xem mã phải nhập đúng mật khẩu", async () => {
    onDevice(laptop);
    expect(await showRecoveryCodeAction({}, form({ password: "sai-mat-khau" }))).toEqual({ ok: false, message: "Mật khẩu không đúng." });
    expect(await myCode()).toMatch(/^.{4}(-.{4}){3}$/);
    onDevice(new Map());
    expect(await showRecoveryCodeAction({}, form({ password: OLD }))).toEqual({ ok: false, message: SESSION_EXPIRED });
  });

  it("mã đúng: đặt mật khẩu mới, đăng nhập luôn, máy khác bị đăng xuất, mã cũ hết dùng", async () => {
    onDevice(laptop);
    const code = await myCode();
    const fresh: Jar = new Map();
    onDevice(fresh);
    const done = await use(code.toLowerCase());
    expect(done.code).toMatch(/^.{4}(-.{4}){3}$/);
    expect(done.code).not.toBe(code);
    expect(await requireUserId()).toBe(userId);
    await expectSignedOut(laptop, "/login?out=doi");
    onDevice(new Map());
    expect((await use(code)).error).toContain("chưa đúng");
    expect((await use(done.code!)).code).toBeTruthy();
  });

  it("mã sai và email lạ trả cùng một câu, không cấp phiên; sai 5 lần thì khoá cả mã đúng", async () => {
    onDevice(laptop);
    const code = await myCode();
    const stranger: Jar = new Map();
    onDevice(stranger);
    const wrong = await use("AAAA-AAAA-AAAA-AAAA");
    expect((await use(code, FORGOT, "khong-co@example.com")).error).toBe(wrong.error);
    for (let i = 0; i < 4; i++) await use("AAAA-AAAA-AAAA-AAAA");
    expect((await use(code)).error).toContain("nhiều lần");
    expect(stranger.has(SESSION_COOKIE)).toBe(false);
  }, 15_000);

  it("mật khẩu mới dễ đoán thì báo ngay, không mất lượt", async () => {
    onDevice(laptop);
    const code = await myCode();
    onDevice(new Map());
    for (let i = 0; i < 6; i++) expect((await use(code, "12345678")).passwordError).toBeTruthy();
    expect((await use(code)).code).toBeTruthy();
  });
});
