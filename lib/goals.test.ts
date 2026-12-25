import { describe, expect, it } from "vitest";
import { autoStatus, goalsOf, isGoalDone, percentFor, periodName, sortGoals, type Goal } from "./goals";
import { childPeriods, parsePeriod, periodLabel, periodOf, shiftPeriod } from "./period";

const goal = (title: string, o: Partial<Goal> = {}): Goal => ({
  id: title, title, level: "month", start: "2026-10-01", type: "Thường", done: false, habitId: null, threshold: null, taskIds: [], parentId: null, ...o,
});

describe("kỳ Năm / Quý / Tháng / Tuần", () => {
  it("periodOf", () => {
    expect(periodOf("year", "2026-10-26")).toEqual({ level: "year", key: "2026", start: "2026-01-01", end: "2026-12-31" });
    expect(periodOf("quarter", "2026-10-26")).toEqual({ level: "quarter", key: "2026-Q4", start: "2026-10-01", end: "2026-12-31" });
    expect(periodOf("quarter", "2026-02-10").end).toBe("2026-03-31");
    expect(periodOf("month", "2026-02-10")).toEqual({ level: "month", key: "2026-02", start: "2026-02-01", end: "2026-02-28" });
    expect(periodOf("week", "2026-10-28")).toEqual({ level: "week", key: "2026-W44", start: "2026-10-26", end: "2026-11-01" });
  });

  it("tuần ISO qua năm: 29/12/2025–04/01/2026 là 2026-W01", () => {
    expect(periodOf("week", "2026-01-01").key).toBe("2026-W01");
    expect(periodOf("week", "2025-12-29").key).toBe("2026-W01");
    expect(periodOf("week", "2027-01-01").key).toBe("2026-W53"); // 2026 có 53 tuần ISO
  });

  it("parsePeriod đọc lại đúng key, sai định dạng → null", () => {
    for (const [level, key] of [["year", "2026"], ["quarter", "2026-Q4"], ["month", "2026-10"], ["week", "2026-W01"], ["week", "2026-W53"]] as const) {
      expect(parsePeriod(level, key)?.key).toBe(key);
    }
    expect(parsePeriod("week", "2025-W53")).toBeNull(); // 2025 chỉ có 52 tuần ISO
    expect(parsePeriod("quarter", "2026-Q5")).toBeNull();
    expect(parsePeriod("month", "2026-13")).toBeNull();
    expect(parsePeriod("year", "abc")).toBeNull();
  });

  it("shiftPeriod qua năm", () => {
    expect(shiftPeriod(parsePeriod("quarter", "2026-Q4")!, 1).key).toBe("2027-Q1");
    expect(shiftPeriod(parsePeriod("month", "2026-01")!, -1).key).toBe("2025-12");
    expect(shiftPeriod(parsePeriod("week", "2026-W01")!, -1).key).toBe("2025-W52");
    expect(shiftPeriod(parsePeriod("year", "2026")!, 1).key).toBe("2027");
  });

  it("childPeriods: Năm → 4 Quý + 12 Tháng, Quý → 3 Tháng, Tháng → tuần, Tuần → rỗng", () => {
    const y = childPeriods(parsePeriod("year", "2026")!);
    expect(y.filter((p) => p.level === "quarter").map((p) => p.key)).toEqual(["2026-Q1", "2026-Q2", "2026-Q3", "2026-Q4"]);
    expect(y.filter((p) => p.level === "month")).toHaveLength(12);
    expect(childPeriods(parsePeriod("quarter", "2026-Q4")!).map((p) => p.key)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(childPeriods(parsePeriod("month", "2026-08")!)).toHaveLength(6);
    expect(childPeriods(parsePeriod("week", "2026-W44")!)).toEqual([]);
  });

  it("periodLabel", () => {
    expect(periodLabel(parsePeriod("quarter", "2026-Q4")!)).toBe("Quý 4/2026");
    expect(periodLabel(parsePeriod("week", "2026-W44")!)).toBe("Tuần 26/10–1/11");
  });
});

describe("danh sách mục tiêu của một kỳ", () => {
  it("goalsOf lọc đúng cấp + kỳ; mục tiêu cũ Ưu tiên xếp đầu, còn lại giữ thứ tự tạo", () => {
    const goals = [goal("T1"), goal("T2"), goal("U", { type: "Ưu tiên" }), goal("Khác kỳ", { start: "2026-11-01" }), goal("Năm", { level: "year", start: "2026-01-01" })];
    const month = goalsOf(goals, parsePeriod("month", "2026-10")!);
    expect(month.map((g) => g.title)).toEqual(["T1", "T2", "U"]);
    expect(sortGoals(month).map((g) => g.title)).toEqual(["U", "T1", "T2"]);
  });

  it("periodName", () => {
    expect([periodName("year", "2026-01-01"), periodName("quarter", "2026-10-01"), periodName("month", "2026-02-01"), periodName("week", "2026-10-26")]).toEqual(["2026", "Quý 4", "Tháng 2", "Tuần 26/10–1/11"]);
  });
});

describe("tự xong (SPEC.md mục 5.3)", () => {
  const habits = [{ id: "h1", name: "Đọc sách", from: "2026-10-01", to: null, order: 1 }];
  const month = parsePeriod("month", "2026-10")!;
  const ctx = (doneByDay: Record<string, string[]>, taskDone = new Map<string, boolean>()) => ({
    period: month, today: "2026-10-04", habits, doneByDay, taskDone,
  });

  it("ngày tạm nghỉ không bị đòi; nghỉ trọn kỳ thì không tự xong", () => {
    const g = goal("G", { habitId: "h1", threshold: 80, start: "2026-10-01" });
    const rest = (from: string, to: string, done = {}) => autoStatus(g, { ...ctx(done), habits: [{ ...habits[0], pauses: [{ from, to }] }] });
    expect(rest("2026-10-02", "2026-10-13").auto).toMatchObject([{ need: 16, most: 20 }]);
    expect(rest("2026-10-02", "2026-10-13", { "2026-10-03": ["Đọc sách"] }).auto).toMatchObject([{ count: 1, need: 17, most: 21 }]);
    expect(rest("2026-09-01", "2026-11-13")).toMatchObject({ autoDone: false, auto: [{ most: 31 }] });
  });

  it("theo thói quen: hết kỳ xét %, chưa hết kỳ phải đủ số ngày của cả kỳ", () => {
    const g = goal("Đọc 80%", { habitId: "h1", threshold: 75 });
    const three = { "2026-10-01": ["Đọc sách"], "2026-10-02": ["Đọc sách"], "2026-10-04": ["Đọc sách"] }; // lỡ ngày 3
    // mới ngày 4: 75% nhưng chưa đủ 24/31 ngày
    expect(autoStatus(g, ctx(three))).toEqual({ autoDone: false, auto: [{ kind: "habit", habit: "Đọc sách", count: 3, need: 24, most: 31 }] });
    const days = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`2026-10-${String(i + 1).padStart(2, "0")}`, ["Đọc sách"]]));
    expect(autoStatus(g, { ...ctx(days(24)), today: "2026-10-25" }).autoDone).toBe(true); // làm đủ rồi, không cần chờ hết tháng
    expect(autoStatus(g, { ...ctx(days(23)), today: "2026-10-25" }).autoDone).toBe(false);
    expect(autoStatus(g, { ...ctx(days(24)), today: "2026-11-01" }).autoDone).toBe(true);
    expect(autoStatus(g, { ...ctx(days(20)), today: "2026-11-01" }).autoDone).toBe(false);
  });

  it("nói bằng số ngày, lưu bằng phần trăm: ra đúng số ngày đã gõ", () => {
    for (const [perWeek, most] of [[null, 31], [null, 7], [3, 14]] as const)
      for (let n = 1; n <= most; n++) {
        const g = goal("Tập", { habitId: "h1", threshold: percentFor(n, most)!, start: "2026-10-01" });
        const period = most === 7 ? parsePeriod("week", "2026-W41")! : parsePeriod("month", "2026-10")!;
        const base = ctx({});
        const auto = autoStatus(g, { ...base, period, habits: base.habits.map((h) => ({ ...h, perWeek })) }).auto[0];
        expect(auto).toMatchObject({ need: n, most });
      }
    expect([percentFor(0, 31), percentFor(32, 31), percentFor(2.5, 31)]).toEqual([null, null, null]);
    expect(percentFor(200, 365)).toBe(55);
  });

  it("kỳ chưa tới → 0 ngày, không tự xong", () => {
    const g = goal("Tháng sau", { habitId: "h1", threshold: 50, start: "2026-11-01" });
    expect(autoStatus(g, { ...ctx({}), period: parsePeriod("month", "2026-11")! })).toEqual({
      autoDone: false,
      auto: [{ kind: "habit", habit: "Đọc sách", count: 0, need: 15, most: 30 }],
    });
  });

  it("theo task: đủ task xong → tự xong; task đã xóa bỏ qua", () => {
    const g = goal("Chương 3", { taskIds: ["t1", "t2", "đã-xóa"] });
    expect(autoStatus(g, ctx({}, new Map([["t1", true], ["t2", false]])))).toEqual({ autoDone: false, auto: [{ kind: "tasks", done: 1, total: 2 }] });
    expect(autoStatus(g, ctx({}, new Map([["t1", true], ["t2", true]]))).autoDone).toBe(true);
  });

  it("không gắn gì → không tự xong; xong = tích tay hoặc tự xong", () => {
    expect(autoStatus(goal("A"), ctx({}))).toEqual({ autoDone: false, auto: [] });
    expect([goal("A", { autoDone: true }), goal("B", { done: true }), goal("C")].map(isGoalDone)).toEqual([true, true, false]);
  });
});
