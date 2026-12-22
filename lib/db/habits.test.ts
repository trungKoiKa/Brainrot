// Thói quen: đổi tên, tạm dừng, hoàn tác xoá (chạy trên PGlite).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { doneHabits } from "@/lib/habits";
import type { Db } from "./client";
import { listDailyLogsBetween, saveDailyLog, setHabitDay } from "./daily-logs";
import { createHabit, deleteHabit, listHabits, renameHabit, restoreHabit, setHabitEnd } from "./habits";
import { DEFAULT_USER_ID, users } from "./schema";
import { createTestDb } from "./test-db";

let db: Db;
let close: () => Promise<void>;
let other: string;
const ME = DEFAULT_USER_ID;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
  [{ id: other }] = await db.insert(users).values({ name: "Bạn", email: "ban@example.com" }).returning({ id: users.id });
}, 30_000);
afterAll(() => close());

const doneOn = async (day: string) => (await listDailyLogsBetween(db, ME, day, day)).flatMap(doneHabits);

describe("đổi tên thói quen", () => {
  it("giữ mọi ngày đã tích, đổi chỗ nhắc [[tên cũ]]; không đổi được của người khác", async () => {
    const id = await createHabit(db, ME, "Chạy bộ", "2026-12-20", 1);
    await setHabitDay(db, ME, "2026-12-21", id, true);
    await saveDailyLog(db, ME, "2026-12-21", { done: "Đã [[Chạy bộ]] 3km", dropped: "", learned: "", exercised: null });

    await expect(renameHabit(db, other, id, "Của tôi")).rejects.toThrow();
    await renameHabit(db, ME, id, "Đi bộ");
    expect((await listHabits(db, ME)).find((h) => h.id === id)).toMatchObject({ name: "Đi bộ", from: "2026-12-20" });
    expect(await doneOn("2026-12-21")).toEqual(["Đi bộ"]);
    expect((await listDailyLogsBetween(db, ME, "2026-12-21", "2026-12-21"))[0].done).toBe("Đã [[Đi bộ]] 3km");
  });

  it("“Tập thể dục”: ngày cũ chỉ có checkbox cũng đi theo tên mới, trong các tháng được theo dõi", async () => {
    const id = await createHabit(db, ME, "Tập thể dục", "2026-10-01", 2);
    for (const day of ["2026-09-30", "2026-10-05"]) await saveDailyLog(db, ME, day, { done: "", dropped: "", learned: "", exercised: true });
    await renameHabit(db, ME, id, "Tập gym");
    expect(await doneOn("2026-10-05")).toEqual(["Tập gym"]);
    expect(await doneOn("2026-09-30")).toEqual(["Tập thể dục"]); // ngoài thời gian theo dõi: giữ nguyên
    await renameHabit(db, ME, id, "Tập thể dục"); // Hoàn tác
    expect(await doneOn("2026-10-05")).toEqual(["Tập thể dục"]);
  });
});

it("xoá rồi hoàn tác giữ ngày bắt đầu và ngày tạm dừng thật", async () => {
  const id = await createHabit(db, ME, "Thiền", "2026-12-12", 3);
  await setHabitEnd(db, ME, id, "2026-12-20");
  const snap = (await deleteHabit(db, ME, id))!;
  await restoreHabit(db, ME, snap);
  expect((await listHabits(db, ME)).find((h) => h.id === id)).toMatchObject({ from: "2026-12-12", to: "2026-12-20" });
});
