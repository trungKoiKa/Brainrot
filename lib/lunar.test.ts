import { describe, expect, it } from "vitest";
import { addDays } from "./date";
import { lunarOf, lunarText } from "./lunar";

describe("âm lịch", () => {
  // Mùng 1 Tết theo lịch Việt Nam; 2007 và 2030 lệch lịch Trung Quốc một ngày
  it.each(["2007-02-17", "2020-01-25", "2023-01-22", "2024-02-10", "2025-01-29", "2026-02-17", "2027-02-06", "2028-01-26", "2030-02-02"])("Tết %s", (day) => {
    expect(lunarOf(day)).toEqual({ day: 1, month: 1, leap: false });
    expect(lunarOf(addDays(day, -1)).month).toBe(12);
  });

  it("tháng nhuận: 2023 nhuận tháng 2, 2025 nhuận tháng 6", () => {
    expect(lunarOf("2023-03-22")).toEqual({ day: 1, month: 2, leap: true });
    expect(lunarOf("2025-07-25")).toEqual({ day: 1, month: 6, leap: true });
  });

  it("Trung thu 2026 là 25/9; ngày âm liền nhau suốt 3 năm", () => {
    expect(lunarText("2026-09-25")).toBe("Rằm tháng 8 âm lịch");
    let before = lunarOf("2025-12-31");
    for (let d = "2026-01-01"; d < "2029-01-01"; d = addDays(d, 1)) {
      const now = lunarOf(d);
      if (now.day === 1) expect(before.day).toBeGreaterThanOrEqual(29);
      else expect(now).toEqual({ ...before, day: before.day + 1 });
      before = now;
    }
  });
});
