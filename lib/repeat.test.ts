import { describe, expect, it } from "vitest";
import { firstRepeat, isRepeat, nextRepeat, repeatChoices, sayRepeat } from "./repeat";

const T = "2026-12-22"; // thứ Ba
const next = (rule: string, plannedOn: string | null, deadline: string | null = null, today = T) => {
  const { plannedOn: p, deadline: d } = nextRepeat(rule, { plannedOn, deadline }, today);
  return [p, d];
};

describe("việc lặp lại", () => {
  it("chỉ nhận quy tắc hợp lệ", () => {
    for (const ok of ["day", "weekdays", "week:0", "week:6", "month:1", "month:31"]) expect(isRepeat(ok)).toBe(true);
    for (const bad of ["", "week", "week:7", "month:0", "month:32", "year", null, 3]) expect(isRepeat(bad)).toBe(false);
  });
  it("lần kế tiếp sau hôm nay và sau ngày đã xếp", () => {
    expect(next("day", T)).toEqual(["2026-12-23", null]);
    expect(next("day", "2026-12-18")).toEqual(["2026-12-23", null]); // trễ mấy ngày cũng chỉ còn một lần
    expect(next("day", "2026-12-23")).toEqual(["2026-12-24", null]); // làm sớm
    expect(next("weekdays", "2026-12-25", null, "2026-12-25")).toEqual(["2026-12-28", null]); // thứ Sáu → thứ Hai
    expect(next("week:2", T)).toEqual(["2026-12-29", null]);
  });
  it("dời một lần sang ngày khác thì lần sau vẫn đúng thứ cũ", () => {
    expect(next("week:5", "2026-12-26", null, "2026-12-26")).toEqual(["2027-01-01", null]);
  });
  it("ngày 31 ở tháng ngắn là ngày cuối tháng, rồi trở lại 31", () => {
    expect(next("month:31", "2027-01-31", null, "2027-01-31")).toEqual(["2027-02-28", null]);
    expect(next("month:31", "2027-02-28", null, "2027-02-28")).toEqual(["2027-03-31", null]);
  });
  it("hạn dời theo; việc chỉ có hạn thì vẫn chỉ có hạn", () => {
    expect(next("week:2", T, "2026-12-24")).toEqual(["2026-12-29", "2026-12-31"]);
    expect(next("month:25", null, "2026-12-25")).toEqual([null, "2027-01-25"]);
    expect(next("day", null)).toEqual(["2026-12-23", null]);
  });
  it("lần đầu, lựa chọn, câu nói", () => {
    expect(firstRepeat("week:2", T)).toBe(T);
    expect(firstRepeat("week:1", T)).toBe("2026-12-28");
    expect(repeatChoices(T)).toEqual(["day", "weekdays", "week:2", "month:22"]);
    expect(repeatChoices(T, "week:5")).toContain("week:5");
    expect(["day", "weekdays", "week:0", "month:5", "month:31"].map(sayRepeat)).toEqual(["mỗi ngày", "thứ Hai tới thứ Sáu", "mỗi Chủ nhật", "ngày 5 mỗi tháng", "cuối mỗi tháng"]);
  });
});
