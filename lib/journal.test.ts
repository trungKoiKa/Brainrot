import { describe, expect, it } from "vitest";
import { buildJournal, dayName, daySummary, firstDay, learnedLines, noteFromLine, oldestMonth } from "./journal";
import type { DailyLog, Habit } from "./types";

const log = (date: string, over: Partial<DailyLog> = {}): DailyLog => ({
  id: date, title: date, date, done: "", dropped: "", learned: "", tomorrowTop3: "", exercised: false, habits: [], ...over,
});
const habit: Habit = { id: "h1", name: "Đọc sách", from: "2026-10-01", to: null, order: 1 };
const base = { from: "2026-12-01", to: "2026-12-08", logs: [], tasks: [], habits: [habit], notes: [] };

describe("buildJournal", () => {
  it("mới nhất trước, ngày trống liền nhau gộp một dòng", () => {
    const out = buildJournal({ ...base, always: "2026-12-08", logs: [log("2026-12-04", { done: "Xong chương 2" })] });
    expect(out.map((e) => (e.type === "day" ? e.day : `${e.from}→${e.to} (${e.days.length})`))).toEqual([
      "2026-12-08",
      "2026-12-05→2026-12-07 (3)",
      "2026-12-04",
      "2026-12-01→2026-12-03 (3)",
    ]);
  });
  it("chỉ tích thói quen thì ngày có mục nhưng không tính là đã ghi nhật ký", () => {
    const [day] = buildJournal({ ...base, from: "2026-12-04", to: "2026-12-04", logs: [log("2026-12-04", { habits: ["Đọc sách"] })] });
    expect(day).toEqual({ type: "day", day: "2026-12-04", log: null, items: [{ kind: "habit", id: "h1", title: "Đọc sách" }] });
  });
  it("xếp việc theo Ngày xong, ghi chú theo Ngày học; bỏ ngày ngoài khoảng", () => {
    const out = buildJournal({
      ...base,
      tasks: [{ id: "t1", title: "A", doneOn: "2026-12-02" }, { id: "t2", title: "B", doneOn: "2026-11-30" }, { id: "t3", title: "C", doneOn: null }],
      notes: [{ id: "n1", title: "N", learnedOn: "2026-12-02", createdTime: "2026-12-05T01:00:00.000Z" }],
    });
    expect(out.filter((e) => e.type === "day")).toEqual([
      { type: "day", day: "2026-12-02", log: null, items: [{ kind: "task", id: "t1", title: "A" }, { kind: "note", id: "n1", title: "N" }] },
    ]);
  });
});

describe("oldestMonth", () => {
  it("mặc định tháng này, nửa đầu tháng thêm tháng trước; không lùi quá dữ liệu đầu tiên", () => {
    expect(oldestMonth(undefined, "2026-12-22", "2026-10-03")).toBe("2026-12");
    expect(oldestMonth(undefined, "2027-01-05", "2026-10-03")).toBe("2026-12");
    expect(oldestMonth("2026-11", "2026-12-22", "2026-10-03")).toBe("2026-11");
    expect(oldestMonth("2020-01", "2026-12-22", "2026-10-03")).toBe("2026-10");
    expect(oldestMonth("2026-13", "2026-12-22", "2026-10-03")).toBe("2026-12");
    expect(oldestMonth("2027-05", "2026-12-22", null)).toBe("2026-12");
  });
  it("firstDay lấy ngày sớm nhất của mọi nguồn", () => {
    expect(firstDay([log("2026-11-02")], [{ doneOn: "2026-10-30" }, { doneOn: null }], [])).toBe("2026-10-30");
    expect(firstDay([], [], [])).toBeNull();
  });
});

describe("noteFromLine", () => {
  it("bỏ gạch đầu dòng; có nhắc mục khác thì giữ nguyên văn ở tóm tắt", () => {
    expect(noteFromLine("- DMA là gì")).toEqual({ title: "DMA là gì", summary: "" });
    expect(noteFromLine("Nối [[SPI]] với DMA")).toEqual({ title: "Nối SPI với DMA", summary: "Nối [[SPI]] với DMA" });
  });
  it("dòng dài cắt tên ở khoảng trắng, nguyên văn ở tóm tắt", () => {
    const long = "chữ ".repeat(80).trim();
    const n = noteFromLine(long);
    expect(n.title.length).toBeLessThanOrEqual(200);
    expect(n.title.endsWith("chữ…")).toBe(true);
    expect(n.summary).toBe(long);
  });
  it("learnedLines nhận ra ghi chú đã có cùng tên", () => {
    expect(learnedLines("- DMA là gì\n\nUART", { "dma là gì": "n1" })).toEqual([
      { line: "- DMA là gì", noteId: "n1" },
      { line: "UART", noteId: null },
    ]);
  });
});

it("daySummary: chỉ kể thứ có thật", () => {
  const items = (kinds: ("task" | "habit" | "note")[]) => kinds.map((kind) => ({ kind }));
  expect(daySummary(items(["task", "habit", "task", "note"]))).toBe("Xong 2 việc, 1 thói quen, 1 ghi chú");
  expect(daySummary(items(["habit"]))).toBe("1 thói quen");
  expect(daySummary([])).toBe("");
});

it("dayName", () => {
  expect(dayName("2026-12-22", "2026-12-22")).toBe("Hôm nay");
  expect(dayName("2026-12-21", "2026-12-22")).toBe("Hôm qua");
  expect(dayName("2026-12-20", "2026-12-22")).toBe("Chủ nhật");
});
