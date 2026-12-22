import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { setHabitDay, saveDailyLog } from "./db/daily-logs";
import type { Db } from "./db/client";
import { loadExport } from "./db/export";
import { createGoal, trashGoal } from "./db/goals";
import { createHabit, listHabits } from "./db/habits";
import { createIdea } from "./db/ideas";
import { DEFAULT_USER_ID as ME, users } from "./db/schema";
import { createTask } from "./db/tasks";
import { createTestDb } from "./db/test-db";
import { exportHtml } from "./export";
import { dailyReminderIcs, isTime } from "./reminder";

let db: Db;
let close: () => Promise<void>;
let other: string;
const task = (title: string, goalId: string | null = null) => ({ title, project: null, priority: null, deadline: "2026-12-25", plannedOn: null, goalId });

beforeAll(async () => {
  ({ db, close } = await createTestDb());
  [{ id: other }] = await db.insert(users).values({ name: "Bạn", email: "ban@example.com", passwordHash: "scrypt$muoi$bam" }).returning({ id: users.id });
}, 30_000);
afterAll(() => close());

describe("tải dữ liệu về", () => {
  it("đủ mọi loại của mình, không có gì của người khác, không có hash mật khẩu", async () => {
    const goal = await createGoal(db, other, "week", "2026-12-21", "Xong <chương 3>", "Thường");
    const gone = await createGoal(db, other, "week", "2026-12-21", "Đã bỏ", "Thường");
    await trashGoal(db, other, gone, true);
    await createTask(db, other, task("Viết & sửa", goal));
    await createTask(db, ME, task("Việc của người khác"));
    await createHabit(db, other, "Đọc sách", "2026-12-01", 0);
    const [habit] = await listHabits(db, other);
    await setHabitDay(db, other, "2026-12-21", habit.id, true);
    await saveDailyLog(db, other, "2026-12-21", { done: "Xem [[Viết & sửa]]\nngủ sớm", dropped: "", learned: "", exercised: null });
    await createIdea(db, other, "Làm app");

    const data = (await loadExport(db, other))!;
    expect(data.goals).toHaveLength(1);
    expect(data.goals[0]).toMatchObject({ title: "Xong <chương 3>", tasks: ["Viết & sửa"] });
    expect(data.habits).toMatchObject([{ name: "Đọc sách", days: ["2026-12-21"] }]);
    expect(data.journal).toHaveLength(1);
    const raw = JSON.stringify(data);
    for (const no of ["Việc của người khác", "scrypt", other, "Đã bỏ"]) expect(raw).not.toContain(no);

    const html = exportHtml(data, new Date("2026-12-22T05:00:00Z"));
    expect(html).toContain("Xong &lt;chương 3&gt;");
    expect(html).toContain("Xem Viết &amp; sửa<br>ngủ sớm");
    expect(html).toContain("Đã làm 1 ngày: 21/12/2026");
    expect(html).toContain("Tuần 21–27/12");
    expect(html).toContain("Tải về ngày 22/12/2026");
    expect(html).not.toContain("Ghi chú (");
  });

  it("tài khoản không còn → null", async () => {
    expect(await loadExport(db, "00000000-0000-4000-8000-00000000dead")).toBeNull();
  });
});

describe("nhắc mỗi ngày", () => {
  it("sự kiện lặp hằng ngày, có chuông, đúng giờ Việt Nam", () => {
    const ics = dailyReminderIcs({ title: "Mở Brainrot, viết nhật ký", at: "21:05", day: "2026-12-22", url: "https://x.test/today", uid: "u@b", stamp: new Date("2026-12-22T01:02:03.456Z") });
    for (const line of ["DTSTART;TZID=Asia/Ho_Chi_Minh:20261222T210500", "DTSTAMP:20261222T010203Z", "RRULE:FREQ=DAILY", "SUMMARY:Mở Brainrot\\, viết nhật ký", "BEGIN:VALARM"]) expect(ics.split("\r\n")).toContain(line);
    expect(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
  it("giờ sai thì từ chối", () => {
    expect(["21:00", "00:00", "24:00", "9:00", "", "21:60"].map(isTime)).toEqual([true, true, false, false, false, false]);
  });
});
