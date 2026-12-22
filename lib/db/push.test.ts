import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createUser, deleteUser } from "./account";
import type { Db } from "./client";
import { MAX_DEVICES, claimDue, deviceHour, dropDevices, removeDevice, saveDevice } from "./push";
import { pushDevices } from "./schema";
import { createTestDb } from "./test-db";

let db: Db;
let close: () => Promise<void>;
let me: string;
let other: string;
let n = 0;
const DAY = "2026-12-23";
const at = (hour: number, day = DAY) => ({ day, hour });
const claimed = async (hour: number, day = DAY) => (await claimDue(db, at(hour, day))).map((d) => d.endpoint).sort();

beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());
beforeEach(async () => {
  await db.delete(pushDevices);
  me = (await createUser(db, { email: `a${++n}@example.com`, passwordHash: "x" }))!;
  other = (await createUser(db, { email: `b${n}@example.com`, passwordHash: "x" }))!;
});

describe("máy bật nhắc", () => {
  it("mỗi ngày nhắc một lần, đúng giờ; gọi lại hay gọi cùng lúc không nhắc thêm", async () => {
    await saveDevice(db, me, "m1", 20, at(9));
    await saveDevice(db, other, "m2", 7, at(9)); // 7 giờ đã qua → từ mai
    expect(await claimed(19)).toEqual([]);
    const both = await Promise.all([claimed(20), claimed(20)]);
    expect(both.flat()).toEqual(["m1"]);
    expect(await claimed(21)).toEqual([]);
    expect(await claimed(7, "2026-12-24")).toEqual(["m2"]);
    expect(await claimed(20, "2026-12-24")).toEqual(["m1"]);
  });

  it("lượt trước không chạy thì giờ sau bù, quá một giờ thì thôi", async () => {
    await saveDevice(db, me, "m1", 20, at(9));
    expect(await claimed(22)).toEqual([]);
    expect(await claimed(21)).toEqual(["m1"]);
  });

  it("chỉ xem và tắt được máy của mình; máy đổi người đăng nhập thì theo người mới", async () => {
    await saveDevice(db, me, "m1", 20, at(9));
    expect(await deviceHour(db, other, "m1")).toBeNull();
    await removeDevice(db, other, "m1");
    expect(await deviceHour(db, me, "m1")).toBe(20);
    await saveDevice(db, other, "m1", 8, at(9));
    expect(await deviceHour(db, me, "m1")).toBeNull();
    expect(await deviceHour(db, other, "m1")).toBe(8);
  });

  it("có giới hạn số máy, vẫn đổi giờ được; xoá tài khoản thì xoá máy", async () => {
    for (let i = 0; i < MAX_DEVICES; i++) await saveDevice(db, me, `m${i}`, 20, at(9));
    await expect(saveDevice(db, me, "thêm", 20, at(9))).rejects.toThrow("quá nhiều máy");
    await saveDevice(db, me, "m0", 21, at(9));
    expect(await deviceHour(db, me, "m0")).toBe(21);
    const [first] = await claimDue(db, at(21));
    await dropDevices(db, [first.id]);
    expect(await db.select().from(pushDevices)).toHaveLength(MAX_DEVICES - 1);
    await deleteUser(db, me);
    expect(await db.select().from(pushDevices)).toEqual([]);
  });
});
