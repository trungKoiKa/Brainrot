import { describe, expect, it } from "vitest";
import type { Task } from "./types";
import { dayHeading, groupTasks, isSunday, plannedNote } from "./week-days";

const task = (id: string, over: Partial<Task>): Task => ({
  id, title: id, project: null, status: "Chưa làm", priority: null, deadline: null, plannedOn: null, note: "",
  doneOn: null, topOn: null, createdTime: "", goalIds: [], ...over,
});

describe("Danh sách việc theo ngày (SPEC.md mục 5.2)", () => {
  const today = "2026-10-27"; // Thứ Ba

  it("trễ, từng ngày, để sau; bỏ nhóm trống", () => {
    const list = [
      task("de-sau", {}),
      task("de-sau-co-han", { deadline: "2026-11-20" }),
      task("mai", { plannedOn: "2026-10-28" }),
      task("mai-han-xa", { plannedOn: "2026-10-28", deadline: "2026-10-30" }),
      task("thu-bay-han-truoc", { plannedOn: "2026-10-31", deadline: "2026-10-30" }),
      task("nay", { plannedOn: today }),
      task("nay-cao", { plannedOn: today, priority: "Cao" }),
      task("nay-sao", { plannedOn: today, topOn: today }),
      task("han-nay-xep-mai", { plannedOn: "2026-10-28", deadline: today }),
      task("qua-han-xep-mai", { deadline: "2026-10-25", plannedOn: "2026-10-28" }),
      task("tre", { plannedOn: "2026-10-20", deadline: "2026-11-01" }),
    ];
    expect(groupTasks(list, today).map((g) => [g.group, g.tasks.map((t) => t.id)])).toEqual([
      ["late", ["tre", "qua-han-xep-mai"]],
      [today, ["nay-sao", "nay-cao", "han-nay-xep-mai", "nay"]],
      ["2026-10-28", ["mai-han-xa", "mai"]],
      ["2026-10-31", ["thu-bay-han-truoc"]],
      ["later", ["de-sau-co-han", "de-sau"]],
    ]);
    expect(groupTasks([], today)).toEqual([]);
  });

  it("lề số: hôm nay, ngày mai, thứ trong tuần, xa hơn thì kèm tháng", () => {
    expect(dayHeading(today, today)).toEqual({ mark: "27", note: "Hôm nay", label: "Hôm nay, Thứ Ba 27/10/2026" });
    expect(dayHeading("2026-10-28", today).note).toBe("Ngày mai");
    expect(dayHeading("2026-11-01", today)).toEqual({ mark: "1", note: "Chủ nhật", label: "Chủ nhật 01/11/2026" });
    expect(dayHeading("2026-11-03", today).note).toBe("Thứ Ba, tháng 11");
    expect([isSunday("2026-11-01"), isSunday(today)]).toEqual([true, false]);
  });

  it("nhãn ngày làm", () => {
    expect(["2026-10-26", "2026-10-20", today, "2026-10-28", "2026-10-30"].map((d) => plannedNote(d, today).text)).toEqual([
      "từ hôm qua", "từ 20/10", "hôm nay", "ngày mai", "T6 30/10",
    ]);
  });
});
