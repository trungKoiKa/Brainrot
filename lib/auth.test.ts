import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { checkSession, createSessionToken, passwordMark, readSessionToken, verifySessionToken } from "./auth";
import { hashPassword } from "./password";

// Giá trị chỉ dùng cho test, không phải bí mật thật
const SECRET = "test-secret-for-unit-tests-only-0123456789";
const USER = "00000000-0000-4000-8000-000000000001";
const OTHER = "11111111-1111-4111-8111-111111111111";
const HASH = "scrypt$c2FsdA==$aGFzaA==$2";
const OLD_HASH = "scrypt$c2FsdA==$aGFzaA=="; // đặt trước khi cookie có dấu mật khẩu

const sign = (payload: string) => `${payload}.${createHmac("sha256", SECRET).update(payload).digest("base64url")}`;
const oldToken = (userId = USER, expires = Date.now() + 864e5) => sign(`${userId}.${expires}`);
const hashOf = (hash: string | null) => async () => hash;

beforeEach(() => {
  process.env.AUTH_SECRET = SECRET;
});

describe("cookie phiên ký HMAC", () => {
  it("token hợp lệ trả đúng userId và dấu mật khẩu, hạn 30 ngày", async () => {
    const t = await createSessionToken(USER, HASH);
    expect(await readSessionToken(t)).toEqual({ userId: USER, mark: await passwordMark(USER, HASH) });
    expect(await verifySessionToken(t)).toBe(true);
    const days = (Number(t.split(".")[1]) - Date.now()) / 864e5;
    expect(Math.round(days)).toBe(30);
  });

  it("dấu mật khẩu không để lộ hash, khác nhau giữa hai người dùng cùng hash", async () => {
    const t = await createSessionToken(USER, HASH);
    for (const part of HASH.split("$").slice(0, 3)) expect(t).not.toContain(part);
    expect(await passwordMark(USER, HASH)).not.toBe(await passwordMark(OTHER, HASH));
  });

  it("không sửa được phần nào trong token", async () => {
    const [id, exp, mark, sig] = (await createSessionToken(USER, HASH)).split(".");
    const flipped = sig.slice(0, -1) + (sig.endsWith("A") ? "B" : "A");
    const other = await passwordMark(USER, "scrypt$moi$moi$2");
    for (const fake of [
      `${OTHER}.${exp}.${mark}.${sig}`,
      `${id}.${Number(exp) + 1000}.${mark}.${sig}`,
      `${id}.${exp}.${other}.${sig}`,
      `${id}.${exp}.${mark}.${flipped}`,
      `${id}.${exp}.${sig}`, // bỏ dấu để giả làm cookie kiểu cũ
      `${id}.${exp}..${sig}`,
      `${id}.${exp}.${mark}.${sig}.x`,
    ])
      expect(await readSessionToken(fake)).toBeNull();
  });

  it("từ chối: hết hạn, rác, rỗng, token của bản Notion", async () => {
    const t = await createSessionToken(USER, HASH);
    const [, exp, , sig] = t.split(".");
    expect(await readSessionToken(await createSessionToken(USER, HASH, Date.now() - 31 * 864e5))).toBeNull();
    expect(await readSessionToken(oldToken(USER, Date.now() - 1000))).toBeNull();
    expect(await readSessionToken("abc")).toBeNull();
    expect(await readSessionToken(`${exp}.${sig}`)).toBeNull(); // dạng <hạn>.<chữ ký>
    expect(await readSessionToken(undefined)).toBeNull();
    expect(await verifySessionToken("abc")).toBe(false);
  });

  it("đổi AUTH_SECRET → token cũ hết hiệu lực", async () => {
    const t = await createSessionToken(USER, HASH);
    process.env.AUTH_SECRET = "another-secret-for-unit-tests-only-987654321";
    expect(await readSessionToken(t)).toBeNull();
  });

  it("thiếu / ngắn AUTH_SECRET → coi như chưa đăng nhập, không ném lỗi", async () => {
    const t = await createSessionToken(USER, HASH);
    process.env.AUTH_SECRET = "short";
    expect(await readSessionToken(t)).toBeNull();
  });
});

describe("so cookie với mật khẩu đang lưu", () => {
  it("mật khẩu chưa đổi → vào được; đã đổi → từ chối; tài khoản không còn → từ chối", async () => {
    const t = await createSessionToken(USER, HASH);
    expect(await checkSession(t, hashOf(HASH))).toEqual({ ok: true, userId: USER });
    expect(await checkSession(t, hashOf("scrypt$moi$moi$2"))).toEqual({ ok: false, reason: "password-changed" });
    expect(await checkSession(t, hashOf(null))).toEqual({ ok: false, reason: "account-gone" });
  });

  it("đặt lại đúng mật khẩu cũ vẫn đăng xuất máy khác (mỗi lần băm một muối)", async () => {
    const t = await createSessionToken(USER, await hashPassword("mat-khau-test-123"));
    expect((await checkSession(t, hashOf(await hashPassword("mat-khau-test-123")))).ok).toBe(false);
  });

  it("cookie kiểu cũ: còn dùng được khi mật khẩu chưa đổi, hết ngay khi đổi hoặc xoá tài khoản", async () => {
    expect(await checkSession(oldToken(), hashOf(OLD_HASH))).toEqual({ ok: true, userId: USER });
    expect(await checkSession(oldToken(), hashOf(await hashPassword("mat-khau-moi-123")))).toEqual({ ok: false, reason: "password-changed" });
    expect(await checkSession(oldToken(), hashOf(null))).toEqual({ ok: false, reason: "account-gone" });
  });

  it("cookie giả → từ chối, không hỏi database", async () => {
    const never = async () => {
      throw new Error("không được hỏi database");
    };
    const expires = Date.now() + 864e5;
    for (const fake of [undefined, "", "abc", `${USER}.${expires}.${"A".repeat(43)}`, `${USER}.${expires}.${"A".repeat(22)}.${"A".repeat(43)}`])
      expect(await checkSession(fake, never)).toEqual({ ok: false, reason: "signed-out" });
  });

  it("lỗi database thì ném ra, không coi là hết phiên", async () => {
    const down = async () => {
      throw new Error("mất kết nối");
    };
    await expect(checkSession(await createSessionToken(USER, HASH), down)).rejects.toThrow("mất kết nối");
  });
});
