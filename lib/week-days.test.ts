import { describe, expect, it } from "vitest";
import type { Task } from "./types";
import { groupTasks, plannedNote, taskNote, tasksOnDay, weekDayCards } from "./week-days";

const task = (id: string, over: Partial<Task>): Task => ({
  id, title: id, project: null, status: "Chưa làm", priority: null, deadline: null, plannedOn: null, note: "",
  doneOn: null, topOn: null, createdTime: "", goalIds: [], ...over,
});

describe("Thẻ ngày chế độ Tuần (SPEC.md mục 5.3)", () => {
  it("task thuộc ngày theo Ngày làm / Ngày xong / Hạn, không lặp, Hạn chỉ khi chưa xếp ngày khác", () => {
    const list = [
      task("lam", { plannedOn: "2026-10-27" }),
      task("xong", { status: "Xong", doneOn: "2026-10-27", plannedOn: "2026-10-25" }),
      task("lam-va-han", { plannedOn: "2026-10-27", deadline: "2026-10-27" }),
      task("han", { deadline: "2026-10-27" }),
      task("han-xep-khac", { deadline: "2026-10-27", plannedOn: "2026-10-28" }),
      task("dang-lam-ngay-xong", { status: "Đang làm", doneOn: "2026-10-27" }),
    ];
    expect(tasksOnDay(list, "2026-10-27").map((t) => [t.id, t.dueOnly])).toEqual([
      ["lam", false], ["xong", false], ["lam-va-han", false], ["han", true],
    ]);
  });

  it("7 thẻ từ Thứ Hai, đếm việc xong / tổng", () => {
    const cards = weekDayCards("2026-10-26", [
      task("a", { plannedOn: "2026-10-27", status: "Xong", doneOn: "2026-10-27" }),
      task("b", { plannedOn: "2026-10-27" }),
    ]);
    expect(cards.map((c) => c.date)).toEqual([
      "2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29", "2026-10-30", "2026-10-31", "2026-11-01",
    ]);
    expect(cards[1]).toMatchObject({ doneCount: 1, total: 2 });
    expect(cards[0]).toMatchObject({ doneCount: 0, total: 0 });
  });
});

describe("Danh sách việc theo ngày (v3)", () => {
  const today = "2026-10-27";

  it("nhóm theo ngày sớm nhất, bỏ nhóm trống; trong nhóm ngày sớm trước rồi tới mức ưu tiên cũ", () => {
    const list = [
      task("de-sau", {}),
      task("mai", { plannedOn: "2026-10-28" }),
      task("nay", { plannedOn: today }),
      task("nay-cao", { plannedOn: today, priority: "Cao" }),
      task("qua-han-xep-mai", { deadline: "2026-10-25", plannedOn: "2026-10-28" }),
      task("tre", { plannedOn: "2026-10-20" }),
    ];
    expect(groupTasks(list, today).map((g) => [g.group, g.tasks.map((t) => t.id)])).toEqual([
      ["late", ["tre", "qua-han-xep-mai"]],
      ["today", ["nay-cao", "nay"]],
      ["soon", ["mai"]],
      ["later", ["de-sau"]],
    ]);
    expect(groupTasks([], today)).toEqual([]);
  });

  it("nhãn ngày: chỉ một ý, việc gấp nói trước", () => {
    expect(taskNote(task("a", { deadline: "2026-10-25", plannedOn: "2026-10-28" }), today)).toEqual({ text: "quá hạn chót 2 ngày", urgent: true });
    expect(taskNote(task("a", { deadline: today }), today)).toEqual({ text: "hạn chót hôm nay", urgent: true });
    expect(taskNote(task("a", { deadline: "2026-10-30", plannedOn: "2026-10-26" }), today)).toEqual({ text: "từ hôm qua", urgent: true });
    expect(taskNote(task("a", { plannedOn: "2026-10-30" }), today)).toEqual({ text: "T6 30/10", urgent: false });
    expect(taskNote(task("a", { plannedOn: today, deadline: "2026-10-30" }), today)).toEqual({ text: "hạn chót 30/10", urgent: false });
    expect(taskNote(task("a", { plannedOn: today }), today)).toBeNull();
    expect(taskNote(task("a", {}), today)).toBeNull();
    expect([plannedNote("2026-10-28", today).text, plannedNote("2026-10-20", today).text]).toEqual(["ngày mai", "từ 20/10"]);
  });
});
