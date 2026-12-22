import { describe, expect, it } from "vitest";
import { reminder } from "./remind";
import type { Habit, Task } from "./types";

const today = "2026-12-23"; // thứ Tư
const task = (title: string, extra: Partial<Task> = {}) => ({ id: title, title, status: "Chưa làm", priority: null, deadline: null, plannedOn: today, doneOn: null, topOn: null, project: null, note: "", ...extra }) as unknown as Task;
const habit = (name: string, perWeek: number | null = null) => ({ id: name, name, from: "2026-01-01", to: null, order: 0, perWeek }) as unknown as Habit;
const say = (tasks: Task[], habits: Habit[] = [], doneByDay: Record<string, string[]> = {}) => reminder({ today, tasks, habits, doneByDay });

describe("nội dung nhắc mỗi ngày", () => {
  it("đếm việc còn lại, kể tên ba việc đầu, kèm thói quen chưa tích", () => {
    const r = say([..."ABCDE"].map((t) => task(t)).concat(task("xong", { status: "Xong", doneOn: today })), [habit("Đọc sách"), habit("Chạy")], { [today]: ["Chạy"] });
    expect(r).toEqual({ title: "Còn 5 việc hôm nay", body: "A, B, C và 2 mục nữa\nThói quen: Đọc sách" });
  });

  it("thói quen vài ngày mỗi tuần đã đủ thì không nhắc", () => {
    const done = { "2026-12-21": ["Gym"], "2026-12-22": ["Gym"] };
    expect(say([], [habit("Gym", 2), habit("Đọc")], done)).toEqual({ title: "Thói quen hôm nay", body: "Đọc" });
  });

  it("xong hết thì khen, chưa có gì thì mời ghi; việc chưa xếp ngày không tính là còn", () => {
    expect(say([task("A", { status: "Xong", doneOn: today })]).title).toBe("Hôm nay xong hết rồi");
    expect(say([]).title).toBe("Hôm nay bạn cần làm gì?");
    expect(say([task("để sau", { plannedOn: null })]).title).toBe("Hôm nay bạn cần làm gì?");
  });
});
