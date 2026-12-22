import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { addDays, workdayVN } from "@/lib/date";
import type { Change } from "@/lib/sync";
import { createUser } from "./account";
import type { Db } from "./client";
import { listDailyLogsBetween } from "./daily-logs";
import { createHabit } from "./habits";
import { applyOp } from "./sync";
import { deleteTask, listTasks } from "./tasks";
import { createTestDb } from "./test-db";

let db: Db;
let close: () => Promise<void>;
let me: string;
let other: string;
let n = 0;
const today = workdayVN();
const run = (c: Change, user = me) => applyOp(db, user, { ...c, n: randomUUID() });
const add = (id: string, fields: Record<string, string> = {}): Change => ({ k: "add", id, fields: { title: "Mua pin", ...fields } });
const tick = (id: string, on: boolean, day = today): Change => ({ k: "tick", id, title: "Mua pin", on, day, status: "Chưa làm" });

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());
beforeEach(async () => {
  me = (await createUser(db, { email: `a${++n}@example.com`, passwordHash: "x" }))!;
  other = (await createUser(db, { email: `b${n}@example.com`, passwordHash: "x" }))!;
});

describe("ghi thao tác làm lúc mất mạng", () => {
  it("gửi lại không ra hai việc; mục tiêu, dự án không còn thì vẫn giữ việc", async () => {
    const id = randomUUID();
    const op = add(id, { goal: randomUUID(), project: "Đã xoá", plannedOn: today });
    expect(await run(op)).toBeNull();
    expect(await run(op)).toBeNull();
    expect(await listTasks(db, me)).toMatchObject([{ id, title: "Mua pin", project: null, goalIds: [], plannedOn: today }]);
  });

  it("ngày xong là ngày bấm; ngày chưa tới thì tính hôm nay; tích lại không đổi ngày", async () => {
    const id = randomUUID();
    await run(add(id));
    await run(tick(id, true, addDays(today, -2)));
    await run(tick(id, true, today));
    expect((await listTasks(db, me))[0]).toMatchObject({ status: "Xong", doneOn: addDays(today, -2) });
    await run(tick(id, false));
    await run(tick(id, true, addDays(today, 5)));
    expect((await listTasks(db, me))[0].doneOn).toBe(today);
  });

  it("việc lặp lại: gửi hai lần vẫn chỉ một lần kế tiếp, tính từ ngày bấm", async () => {
    const id = randomUUID();
    const day = addDays(today, -3);
    await run(add(id, { plannedOn: day, repeat: "day" }));
    await run(tick(id, true, day));
    await run(tick(id, true, day));
    expect((await listTasks(db, me)).map((t) => t.plannedOn).sort()).toEqual([day, addDays(day, 1)]);
  });

  it("không đụng được vào việc và thói quen của người khác", async () => {
    const id = randomUUID();
    await run(add(id), other);
    expect(await run(tick(id, true))).toContain("đã bị xoá");
    await run({ k: "drop", id });
    await expect(run(add(id))).rejects.toThrow();
    expect(await listTasks(db, me)).toEqual([]);
    expect(await listTasks(db, other)).toMatchObject([{ status: "Chưa làm" }]);
    const habit = await createHabit(db, other, "Đọc", today, 1);
    expect(await run({ k: "habit", id: habit, name: "Đọc", day: today, on: true })).toContain("đã bị xoá");
  });

  it("việc đã xoá ở máy khác thì báo; hoàn tác thêm; thói quen", async () => {
    const id = randomUUID();
    await run(add(id));
    await deleteTask(db, me, id);
    expect(await run(tick(id, true))).toContain("Mua pin");
    expect(await run({ k: "drop", id })).toBeNull();
    const habit = await createHabit(db, me, "Đọc", today, 1);
    for (let i = 0; i < 2; i++) expect(await run({ k: "habit", id: habit, name: "Đọc", day: today, on: true })).toBeNull();
    expect((await listDailyLogsBetween(db, me, today, today))[0].habits).toEqual(["Đọc"]);
  });
});
