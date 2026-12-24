import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { addDays } from "@/lib/date";
import { createUser } from "./account";
import type { Db } from "./client";
import { listDailyLogsBetween, setHabitDay } from "./daily-logs";
import { createGoal, setTaskGoal } from "./goals";
import { createHabit, deleteHabit, listHabits, restoreHabit } from "./habits";
import { MAX_FAILURES, MAX_FAILURES_PER_EMAIL, clearLoginTurns, takeLoginTurn } from "./login-throttle";
import { habitDays, tasks } from "./schema";
import { countDone, createTask, listTasks, markTaskDone, patchTask, reopenTask, setTaskPlannedOn } from "./tasks";
import { createTestDb } from "./test-db";
import { UserError, isHopeless } from "./user-error";

let db: Db;
let close: () => Promise<void>;
let n = 0;
const user = async () => (await createUser(db, { email: `u${++n}@example.com`, passwordHash: "x" }))!;
const input = (title: string, extra: object = {}) => ({ title, project: null, priority: null, deadline: null, plannedOn: null, ...extra });

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

describe("khoá đăng nhập theo cặp email và mạng", () => {
  const S = "bi-mat";
  it("người lạ gõ sai không khoá được chủ tài khoản ở mạng khác", async () => {
    for (let i = 0; i < 40; i++) await takeLoginTurn(db, "chu@example.com", "9.9.9.9", S);
    expect(await takeLoginTurn(db, "chu@example.com", "9.9.9.9", S)).toBe(false);
    expect(await takeLoginTurn(db, "chu@example.com", "1.1.1.1", S)).toBe(true);
  });
  it("dò bằng nhiều mạng vẫn bị chặn; đúng mật khẩu thì xoá lượt", async () => {
    let ok = 0;
    for (let net = 0; net < 8; net++) for (let i = 0; i < MAX_FAILURES; i++) if (await takeLoginTurn(db, "b@example.com", `10.0.0.${net}`, S)) ok++;
    expect(ok).toBe(MAX_FAILURES_PER_EMAIL);
    await clearLoginTurns(db, "b@example.com", "10.0.0.1", S);
    expect(await takeLoginTurn(db, "b@example.com", "10.0.0.1", S)).toBe(true);
  });
});

describe("hạn mức mỗi tài khoản", () => {
  it("quá số việc một ngày thì báo câu dễ hiểu; việc cũ không tính; người khác không bị ảnh hưởng", async () => {
    const [me, other] = [await user(), await user()];
    await db.execute(sql`insert into tasks (user_id, title, created_at) select ${me}::uuid, 'cũ', now() - interval '3 days' from generate_series(1, 1500)`);
    await createTask(db, me, input("vẫn thêm được"));
    await db.execute(sql`insert into tasks (user_id, title) select ${me}::uuid, 'mới' from generate_series(1, 999)`);
    await expect(createTask(db, me, input("quá"))).rejects.toThrow(UserError);
    await createTask(db, other, input("bình thường"));
  });
});

describe("chỉ tải việc cần", () => {
  it("việc xong lâu rồi thì bỏ, trừ khi đang gắn mục tiêu", async () => {
    const me = await user();
    const today = "2026-12-25";
    const ids: Record<string, string> = {};
    for (const t of ["dở", "vừa xong", "xong lâu", "xong, có mục tiêu"]) ids[t] = await createTask(db, me, input(t));
    await markTaskDone(db, me, ids["vừa xong"], today);
    for (const t of ["xong lâu", "xong, có mục tiêu"]) await markTaskDone(db, me, ids[t], addDays(today, -40));
    await setTaskGoal(db, me, ids["xong, có mục tiêu"], await createGoal(db, me, "week", "2026-12-21", "G", "Thường"));
    const titles = async (o?: Parameters<typeof listTasks>[2]) => (await listTasks(db, me, o)).map((t) => t.title).sort();
    expect(await titles({ doneSince: today })).toEqual(["dở", "vừa xong"]);
    expect(await titles({ doneSince: today, linked: true })).toEqual(["dở", "vừa xong", "xong, có mục tiêu"]);
    expect(await titles()).toHaveLength(4);
    expect(await countDone(db, me)).toBe(3);
  });
});

describe("bỏ tích việc lặp lại", () => {
  const day = "2026-12-21";
  const setup = async () => {
    const me = await user();
    const id = await createTask(db, me, input("Đổ rác", { plannedOn: day, repeat: "week:1" }));
    await markTaskDone(db, me, id, day);
    const next = (await listTasks(db, me)).find((t) => t.id !== id)!;
    return { me, id, next };
  };
  it("lần kế còn y nguyên thì mất theo", async () => {
    const { me, id } = await setup();
    await reopenTask(db, me, id);
    expect((await listTasks(db, me)).map((t) => t.id)).toEqual([id]);
  });
  it("lần kế đã dời ngày hoặc đổi hạn thì giữ lại", async () => {
    const a = await setup();
    await setTaskPlannedOn(db, a.me, a.next.id, "2027-01-02");
    await reopenTask(db, a.me, a.id);
    expect(await listTasks(db, a.me)).toHaveLength(2);
    const b = await setup();
    await patchTask(db, b.me, b.next.id, { deadline: "2027-01-02" });
    await reopenTask(db, b.me, b.id);
    expect(await listTasks(db, b.me)).toHaveLength(2);
  });
});

it("hoàn tác xoá thói quen đứt giữa chừng: chạy lại thì các ngày vẫn về đủ", async () => {
  const me = await user();
  const id = await createHabit(db, me, "Thiền", "2026-12-01", 1);
  for (const d of ["2026-12-02", "2026-12-03"]) await setHabitDay(db, me, d, id, true);
  const snap = (await deleteHabit(db, me, id))!;
  await restoreHabit(db, me, { ...snap, days: [], goals: [] }); // lần đầu chỉ kịp chèn thói quen
  await restoreHabit(db, me, snap);
  expect((await listDailyLogsBetween(db, me, "2026-12-01", "2026-12-31")).filter((l) => l.habits.includes("Thiền"))).toHaveLength(2);
  const other = await user();
  await db.delete(habitDays);
  await restoreHabit(db, other, snap); // id đang thuộc người khác: không ghi gì
  expect(await listHabits(db, other)).toEqual([]);
  expect(await db.select().from(habitDays)).toEqual([]);
});

it("isHopeless: dữ liệu hỏng thì thôi, mất kết nối thì gửi lại", async () => {
  const bad = await db.insert(tasks).values({ userId: "00000000-0000-4000-8000-00000000dead", title: "x" }).catch((e: unknown) => e);
  expect(isHopeless(bad)).toBe(true); // khoá ngoại 23503, Drizzle bọc trong cause
  expect(isHopeless(new UserError("đầy"))).toBe(true);
  expect(isHopeless(new Error("lỗi lạ"))).toBe(false);
  expect(isHopeless(new TypeError("fetch failed"))).toBe(false);
  expect(isHopeless(Object.assign(new Error("hết chỗ kết nối"), { code: "53300" }))).toBe(false);
  expect(isHopeless(new Error("Failed query", { cause: new TypeError("fetch failed") }))).toBe(false);
});
