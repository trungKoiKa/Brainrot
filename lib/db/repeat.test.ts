// Việc lặp lại và thói quen vài ngày mỗi tuần, chạy trên PGlite.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addDays, workdayVN } from "@/lib/date";
import { periodOf } from "@/lib/period";
import type { Db } from "./client";
import { createGoal } from "./goals";
import { createHabit, deleteHabit, listHabits, restoreHabit, setHabitPerWeek } from "./habits";
import { DEFAULT_USER_ID, users } from "./schema";
import { createTask, deleteTask, listTasks, markTaskDone, patchTask, reopenTask, restoreTask } from "./tasks";
import { createTestDb } from "./test-db";

let db: Db;
let close: () => Promise<void>;
let other: string;
const ME = DEFAULT_USER_ID;
const today = workdayVN();
const add = (title: string, extra: Partial<Parameters<typeof createTask>[2]> = {}, user = ME) =>
  createTask(db, user, { title, project: null, priority: null, deadline: null, plannedOn: today, repeat: "day", ...extra });
const named = async (title: string, user = ME) => (await listTasks(db, user)).filter((t) => t.title === title);

beforeAll(async () => {
  ({ db, close } = await createTestDb());
  [{ id: other }] = await db.insert(users).values({ name: "Bạn", email: "ban@example.com" }).returning({ id: users.id });
}, 30_000);
afterAll(() => close());

describe("việc lặp lại", () => {
  it("xong thì có lần kế tiếp, tích lại không ra hai việc, bỏ tích thì lần kế tiếp mất", async () => {
    const id = await add("Tưới cây", { deadline: today });
    await patchTask(db, ME, id, { note: "cả ban công" });
    await markTaskDone(db, ME, id);
    await markTaskDone(db, ME, id);
    const next = (await named("Tưới cây")).filter((t) => t.id !== id);
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ plannedOn: addDays(today, 1), deadline: addDays(today, 1), repeat: "day", status: "Chưa làm", note: "cả ban công", topOn: null });

    await reopenTask(db, ME, id);
    expect(await named("Tưới cây")).toHaveLength(1);
    await markTaskDone(db, ME, id);
    expect(await named("Tưới cây")).toHaveLength(2);
  });
  it("lần kế tiếp đã sửa thì bỏ tích không xoá nó", async () => {
    const id = await add("Đổ rác");
    await markTaskDone(db, ME, id);
    const next = (await named("Đổ rác")).find((t) => t.id !== id)!;
    await patchTask(db, ME, next.id, { note: "nhớ mua túi" });
    await reopenTask(db, ME, id);
    expect(await named("Đổ rác")).toHaveLength(2);
  });
  it("việc thường và người khác không bị ảnh hưởng", async () => {
    const plain = await add("Một lần", { repeat: null });
    await markTaskDone(db, ME, plain);
    expect(await named("Một lần")).toHaveLength(1);

    const id = await add("Của tôi");
    await expect(markTaskDone(db, other, id)).rejects.toThrow();
    await expect(patchTask(db, other, id, { repeat: null })).rejects.toThrow();
    expect(await listTasks(db, other)).toEqual([]);
    expect(await named("Của tôi")).toHaveLength(1);
  });
  it("mục tiêu còn chạy thì lần kế tiếp vẫn thuộc về nó, hết kỳ thì không", async () => {
    const year = await createGoal(db, ME, "year", `${Number(today.slice(0, 4)) + 1}-01-01`, "Cả năm sau", "Thường");
    const past = await createGoal(db, ME, "week", periodOf("week", addDays(today, -7)).start, "Tuần trước", "Thường");
    const a = await add("Chạy bộ", { goalId: year });
    const b = await add("Đi bơi", { goalId: past });
    await markTaskDone(db, ME, a);
    await markTaskDone(db, ME, b);
    expect((await named("Chạy bộ")).map((t) => t.goalIds)).toEqual([[year], [year]]);
    expect((await named("Đi bơi")).find((t) => t.id !== b)!.goalIds).toEqual([]);
  });
  it("đặt lặp lại cho việc Để sau thì có ngày bắt đầu; xoá rồi hoàn tác vẫn lặp lại", async () => {
    const id = await add("Gọi mẹ", { plannedOn: null, repeat: null });
    await patchTask(db, ME, id, { repeat: "day" });
    const [t] = await named("Gọi mẹ");
    expect(t).toMatchObject({ plannedOn: today, repeat: "day" });
    await deleteTask(db, ME, id);
    await restoreTask(db, ME, t);
    expect((await named("Gọi mẹ"))[0].repeat).toBe("day");
  });
});

describe("thói quen vài ngày mỗi tuần", () => {
  it("đặt, đổi, xoá rồi hoàn tác; người khác không đổi được", async () => {
    const id = await createHabit(db, ME, "Tập gym", today, 1, 3);
    const mine = async () => (await listHabits(db, ME)).find((h) => h.id === id);
    expect((await mine())?.perWeek).toBe(3);
    await setHabitPerWeek(db, other, id, 1);
    expect((await mine())?.perWeek).toBe(3);
    await setHabitPerWeek(db, ME, id, 4);
    const snap = await deleteHabit(db, ME, id);
    await restoreHabit(db, ME, snap!);
    expect((await mine())?.perWeek).toBe(4);
  });
});
