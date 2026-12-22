import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "./client";
import { createUser, newUsersToday } from "./account";
import { clearFailures, isLocked, MAX_FAILURES, recentFailures, recordFailure, signUpKey, takeTurn } from "./login-throttle";
import { loginAttempts } from "./schema";
import { createTestDb } from "./test-db";

let db: Db;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
}, 30_000);
afterAll(async () => {
  await close();
});

describe("chống dò mật khẩu", () => {
  it("khoá sau đủ số lần sai; email khác không bị ảnh hưởng; đăng nhập đúng xoá lịch sử", async () => {
    for (let i = 0; i < MAX_FAILURES - 1; i++) await recordFailure(db, "a@example.com");
    expect(isLocked(await recentFailures(db, "a@example.com"))).toBe(false);
    await recordFailure(db, "a@example.com");
    expect(isLocked(await recentFailures(db, "a@example.com"))).toBe(true);
    expect(isLocked(await recentFailures(db, "b@example.com"))).toBe(false);
    await clearFailures(db, "a@example.com");
    expect(await recentFailures(db, "a@example.com")).toBe(0);
  });

  it("gửi cùng lúc nhiều lượt cũng không quá số cho phép; đang bị chặn thì không ghi thêm", async () => {
    const turns = await Promise.all(Array.from({ length: 12 }, () => takeTurn(db, "e@example.com", 5)));
    expect(turns.filter(Boolean).length).toBeLessThanOrEqual(5);
    const n = await recentFailures(db, "e@example.com");
    expect(await takeTurn(db, "e@example.com", 5)).toBe(false);
    expect(await recentFailures(db, "e@example.com")).toBe(n);
    for (let i = 0; i < 5; i++) expect(await takeTurn(db, "f@example.com", 5)).toBe(true);
    expect(await takeTurn(db, "f@example.com", 5)).toBe(false);
  });

  it("lần sai cũ hơn cửa sổ không tính; bản ghi quá 1 ngày bị dọn", async () => {
    await db.insert(loginAttempts).values([
      { email: "c@example.com", createdAt: new Date(Date.now() - 20 * 60_000) },
      { email: "c@example.com", createdAt: new Date(Date.now() - 3 * 24 * 60 * 60_000) },
    ]);
    expect(await recentFailures(db, "c@example.com")).toBe(0);
    await recordFailure(db, "d@example.com"); // kéo theo việc dọn
    const rows = await db.select().from(loginAttempts);
    expect(rows.some((r) => r.email === "c@example.com" && Date.now() - r.createdAt.getTime() > 24 * 60 * 60_000)).toBe(false);
  });
});

describe("đăng ký", () => {
  it("tạo tài khoản; email trùng thì không ghi đè mà trả null", async () => {
    const before = await newUsersToday(db);
    const id = await createUser(db, { email: "moi@example.com", passwordHash: "x" });
    expect(id).toBeTruthy();
    expect(await createUser(db, { email: "moi@example.com", passwordHash: "y" })).toBeNull();
    expect(await newUsersToday(db)).toBe(before + 1);
  });

  it("đếm theo mạng trong một giờ, không lưu địa chỉ thật", async () => {
    const key = signUpKey("203.0.113.7", "bi-mat");
    expect(key).not.toContain("203.0.113.7");
    expect(key).not.toBe(signUpKey("203.0.113.8", "bi-mat"));
    await db.insert(loginAttempts).values([
      { email: key, createdAt: new Date(Date.now() - 50 * 60_000) },
      { email: key, createdAt: new Date(Date.now() - 70 * 60_000) },
    ]);
    expect(await recentFailures(db, key, 60)).toBe(1);
  });
});
