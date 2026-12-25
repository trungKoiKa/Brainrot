import { describe, expect, it } from "vitest";
import {
  doneHabits, habitPeriodPct, habitsForMonth, isHabitActive, isPaused, isResting, buckets, nameClash, pauseDay, rangeStats, readPerWeek, reorder, streaks, toggleHabit, weekCount, weeksMet,
} from "./habits";
import type { Habit } from "./types";
import { daysOfMonth, parsePeriod, periodOf, periodTitle, shiftMonth, weeksOfMonth } from "./period";

const habit = (name: string, o: Partial<Habit> = {}): Habit => ({
  id: name, name, from: "2026-10-01", to: null, order: 1, ...o,
});

describe("lịch (SPEC.md mục 5.3)", () => {
  it("tháng 2/2026 có 28 ngày, tháng 10 có 31", () => {
    expect(daysOfMonth("2026-02")).toHaveLength(28);
    expect(daysOfMonth("2026-10")).toHaveLength(31);
  });
  it("01/01/2026 là Thứ Năm, nằm ở Tuần 1 (tuần bắt đầu 29/12/2025)", () => {
    const [w1] = weeksOfMonth("2026-01");
    expect(w1.monday).toBe("2025-12-29");
    expect(w1.days.indexOf("2026-01-01")).toBe(3); // Thứ Hai = 0 → Thứ Năm = 3
  });
  it("tuần vắt 2 tháng là cùng một tuần ở cả tháng 12 và tháng 1", () => {
    expect(weeksOfMonth("2025-12").at(-1)?.monday).toBe("2025-12-29");
  });
  it("mỗi tháng 4–6 tuần; tháng có 6 tuần", () => {
    expect(weeksOfMonth("2027-02")).toHaveLength(4); // 01/02/2027 Thứ Hai, 28/02 Chủ nhật
    expect(weeksOfMonth("2026-02")).toHaveLength(5); // 01/02/2026 Chủ nhật
    expect(weeksOfMonth("2026-08")).toHaveLength(6); // 01/08/2026 Thứ Bảy, 31/08 Thứ Hai
  });
  it("shiftMonth qua năm", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  });
});

describe("thói quen", () => {
  it("doneHabits gộp checkbox Tập thể dục cũ, không trùng", () => {
    expect(doneHabits({ habits: ["Đọc sách"], exercised: true })).toEqual(["Đọc sách", "Tập thể dục"]);
    expect(doneHabits({ habits: ["Tập thể dục"], exercised: true })).toEqual(["Tập thể dục"]);
    expect(doneHabits({ habits: [], exercised: false })).toEqual([]);
  });

  it("habitsForMonth: thói quen ngừng không hiện tháng sau, tháng cũ vẫn còn; sắp theo thứ tự", () => {
    const habits = [habit("B", { order: 2 }), habit("A", { order: 1, to: "2026-10-01" }), habit("C", { from: "2026-11-01", order: 3 })];
    expect(habitsForMonth(habits, "2026-10").map((h) => h.name)).toEqual(["A", "B"]);
    expect(habitsForMonth(habits, "2026-11").map((h) => h.name)).toEqual(["B", "C"]);
    expect(habitsForMonth(habits, "2026-09")).toEqual([]);
  });

  it("tháng: chia cho số ngày đã qua, ngày tương lai và hôm nay chưa tích không tính", () => {
    const rows = rangeStats(
      [habit("Đọc sách"), habit("Thiền", { order: 2 })],
      { "2026-10-01": ["Đọc sách"], "2026-10-02": ["Đọc sách", "Thiền"], "2026-10-05": ["Đọc sách"] },
      daysOfMonth("2026-10"),
      "2026-10-04",
    );
    expect(rows.map((r) => [r.habit.name, r.count, r.tracked, r.pct])).toEqual([
      ["Đọc sách", 2, 3, 67], // 04 là hôm nay chưa tích, 05 chưa tới
      ["Thiền", 1, 3, 33],
    ]);
  });

  it("tháng đã qua chia cho cả tháng (dữ liệu cũ, bắt đầu ngày 1)", () => {
    const [r] = rangeStats([habit("A", { from: "2026-09-01" })], { "2026-09-01": ["A"] }, daysOfMonth("2026-09"), "2026-10-26");
    expect(r).toMatchObject({ count: 1, tracked: 30, pct: 3 });
  });

  it("streaks: hôm nay chưa tích vẫn giữ chuỗi tới hôm qua", () => {
    const done = new Set(["2026-10-20", "2026-10-21", "2026-10-23", "2026-10-24", "2026-10-25"]);
    expect(streaks(done, "2026-10-26")).toEqual({ current: 3, best: 3 });
    expect(streaks(new Set(["2026-10-26"]), "2026-10-26")).toEqual({ current: 1, best: 1 });
    expect(streaks(new Set(), "2026-10-26")).toEqual({ current: 0, best: 0 });
  });

  it("toggleHabit", () => {
    expect(toggleHabit(["A"], "B", true)).toEqual(["A", "B"]);
    expect(toggleHabit(["A", "B"], "A", false)).toEqual(["B"]);
    expect(toggleHabit(["A"], "A", true)).toEqual(["A"]);
  });
});

describe("rangeStats: tuần vắt qua hai tháng", () => {
  const week = ["2026-10-26", "2026-10-27", "2026-10-28", "2026-10-29", "2026-10-30", "2026-10-31", "2026-11-01"];

  it("% chỉ chia cho ngày đã qua mà thói quen được theo dõi", () => {
    const [r] = rangeStats([habit("Đọc sách", { from: "2026-11-01" })], { "2026-11-01": ["Đọc sách"] }, week, "2026-11-01");
    expect(r).toMatchObject({ tracked: 1, pct: 100 }); // tháng 10 chưa theo dõi → không tính là bỏ
  });

  it("thói quen đã dừng trước kỳ thì không có hàng", () => {
    expect(rangeStats([habit("Chạy", { from: "2026-01-01", to: "2026-09-01" })], {}, week, "2026-11-01")).toEqual([]);
  });

  it("hôm nay: đã tích thì tính, chưa tích thì chưa phải lỡ", () => {
    const h = habit("Ngủ sớm");
    expect(rangeStats([h], { "2026-10-26": ["Ngủ sớm"] }, week, "2026-10-27")[0]).toMatchObject({ count: 1, tracked: 1, pct: 100 });
    expect(rangeStats([h], { "2026-10-27": ["Ngủ sớm"] }, week, "2026-10-27")[0]).toMatchObject({ count: 1, tracked: 2, pct: 50 });
    expect(rangeStats([h], { "2026-10-26": ["Ngủ sớm"] }, week, "2026-10-28")[0]).toMatchObject({ count: 1, tracked: 2, pct: 50 }); // qua ngày rồi thì 27 là lỡ
  });
});

describe("ngày bắt đầu và ngày tạm dừng (v3)", () => {
  const month = daysOfMonth("2026-12");
  const run = habit("Chạy", { from: "2026-12-20" });
  const stat = (h: Habit, done: string[], today: string) => {
    const r = habitPeriodPct(h, Object.fromEntries(done.map((d) => [d, [h.name]])), "2026-12-01", "2026-12-31", today);
    return r && [r.count, r.tracked];
  };

  it("tạo giữa tháng: không bị tính lỡ từ ngày 1; mới tạo hôm nay thì chưa có gì để đếm", () => {
    expect(stat(run, [], "2026-12-20")).toBeNull();
    expect(stat(run, ["2026-12-20"], "2026-12-20")).toEqual([1, 1]);
    expect(stat(run, ["2026-12-20"], "2026-12-23")).toEqual([1, 3]);
    expect(isHabitActive(run, "2026-12")).toBe(true); // vẫn tích bù được các ngày trước 20
  });

  it("tích bù trước ngày bắt đầu: mẫu số lùi về ngày tích sớm nhất", () => {
    expect(stat(run, ["2026-12-17", "2026-12-21"], "2026-12-22")).toEqual([2, 5]); // 17 → 21
  });

  it("dữ liệu cũ YYYY-MM-01: tính cả tháng như trước", () => {
    expect(stat(habit("Cũ", { from: "2026-12-01" }), ["2026-12-05"], "2026-12-11")).toEqual([1, 10]);
    expect(stat(habit("Cũ", { from: "2026-10-01", to: "2026-12-01" }), ["2026-12-05"], "2027-01-10")).toEqual([1, 31]);
  });

  it("rangeStats và habitPeriodPct ra cùng số", () => {
    const [r] = rangeStats([run], { "2026-12-17": ["Chạy"] }, month, "2026-12-22");
    expect([r.count, r.tracked]).toEqual(stat(run, ["2026-12-17"], "2026-12-22"));
  });

  it("tạm dừng: các ngày sau không tính là lỡ, hôm tạm dừng chỉ tính nếu đã làm", () => {
    const paused = { ...habit("Chạy", { from: "2026-12-01" }), to: pauseDay("2026-12-10") };
    expect(paused.to).toBe("2026-12-10");
    expect(stat(paused, ["2026-12-02"], "2026-12-22")).toEqual([1, 9]);
    expect(stat(paused, ["2026-12-10"], "2026-12-22")).toEqual([1, 10]);
    expect([isPaused(paused, "2026-12-09"), isPaused(paused, "2026-12-10")]).toEqual([false, true]);
    expect(rangeStats([paused], {}, ["2026-12-21", "2026-12-22"], "2026-12-22")).toEqual([]); // tuần sau khi dừng: không có hàng
  });

  it("tạm dừng đúng ngày 1: lùi một ngày để không bị hiểu là theo dõi hết tháng", () => {
    expect(pauseDay("2026-12-01")).toBe("2026-11-30");
    expect(isPaused(habit("A", { to: "2026-11-30" }), "2026-12-01")).toBe(true);
    expect(isPaused(habit("A", { to: "2026-12-01" }), "2026-12-15")).toBe(false); // dữ liệu cũ: hết tháng 12 mới dừng
    expect(isPaused(habit("A"), "2026-12-15")).toBe(false);
  });
});

describe("tạm nghỉ rồi theo dõi tiếp", () => {
  const h = habit("Chạy", { from: "2026-12-01", pauses: [{ from: "2026-12-10", to: "2026-12-20" }] });
  const on = (...days: string[]) => Object.fromEntries(days.map((d) => [d, ["Chạy"]]));

  it("ngày nghỉ không tính là lỡ; ngày nghỉ mà vẫn làm thì tính; ngày theo dõi tiếp thì cần làm", () => {
    const stat = (done: Record<string, string[]>) => habitPeriodPct(h, done, "2026-12-01", "2026-12-31", "2026-12-22");
    expect(stat(on("2026-12-02"))).toMatchObject({ count: 1, tracked: 11 }); // 1–9, 20, 21
    expect(stat(on("2026-12-02", "2026-12-15"))).toMatchObject({ count: 2, tracked: 12 });
    expect(habitPeriodPct(h, {}, "2026-12-14", "2026-12-19", "2026-12-22")).toBeNull(); // nghỉ trọn: không có gì để đếm
    expect([isResting(h, "2026-12-09"), isResting(h, "2026-12-10"), isResting(h, "2026-12-19"), isResting(h, "2026-12-20")]).toEqual([false, true, true, false]);
    expect([isResting({ ...h, to: "2026-12-25" }, "2026-12-24"), isResting({ ...h, to: "2026-12-25" }, "2026-12-26")]).toEqual([false, true]);
  });

  it("vài ngày mỗi tuần: tuần nghỉ trọn không phải tuần bỏ", () => {
    const weekly = { ...h, perWeek: 2, pauses: [{ from: "2026-12-07", to: "2026-12-14" }] };
    expect(weeksMet(weekly, on("2026-12-02", "2026-12-03", "2026-12-15", "2026-12-16"), { start: "2026-12-01", end: "2026-12-31" }, "2026-12-21")).toEqual({ met: 2, weeks: 2 });
  });

  it("nghỉ không làm đứt chuỗi và không được đếm vào chuỗi", () => {
    const rest = (d: string) => isResting(h, d);
    const done = new Set(["2026-12-08", "2026-12-09", "2026-12-20", "2026-12-21"]);
    expect(streaks(done, "2026-12-22", rest)).toEqual({ current: 4, best: 4 });
    expect(streaks(new Set(["2026-12-08", "2026-12-20", "2026-12-21"]), "2026-12-22", rest)).toEqual({ current: 2, best: 2 }); // lỡ ngày 9
    const now = { ...h, pauses: undefined, to: "2026-12-10" };
    expect(streaks(new Set(["2026-12-08", "2026-12-09"]), "2027-02-01", (d) => isResting(now, d))).toEqual({ current: 2, best: 2 }); // đang nghỉ
  });
});

describe("quý, năm và tên kỳ", () => {
  const today = "2026-12-22";
  it("buckets: năm là 12 tháng, quý là các tuần; lúc chưa theo dõi hay chưa tới thì để trống", () => {
    const h = habit("Chạy", { from: "2026-10-15" });
    const done = { "2026-10-15": ["Chạy"], "2026-10-20": ["Chạy"], "2026-12-22": ["Chạy"] };
    const year = buckets(h, done, periodOf("year", today), today);
    expect(year.slice(8).map((b) => b.stat && [b.stat.count, b.stat.tracked])).toEqual([null, [2, 17], [0, 30], [1, 22]]);
    expect(year.map((b) => b.now).indexOf(true)).toBe(11);
    const quarter = buckets(h, done, periodOf("quarter", today), today);
    expect([quarter.length, quarter[0].start, quarter[0].end, quarter[1].start, quarter.at(-1)!.end]).toEqual([14, "2026-10-01", "2026-10-04", "2026-10-05", "2026-12-31"]);
    expect(quarter[0].stat).toBeNull();
    expect(quarter[2].stat).toEqual({ pct: 25, count: 1, tracked: 4 }); // 15 → 18/10
    expect(quarter.at(-1)!.stat).toBeNull();
  });

  it("weeksMet: tuần làm dư không bù cho tuần bỏ; tuần này chưa đủ thì chưa tính", () => {
    const h = { ...habit("Gym", { from: "2026-11-30" }), perWeek: 3 };
    const on = (...days: string[]) => Object.fromEntries(days.map((d) => [`2026-12-${d}`, ["Gym"]]));
    const month = { start: "2026-11-30", end: "2026-12-27" };
    // tuần 30/11: 5 ngày, tuần 7/12: 1 ngày, tuần 14/12: 3 ngày, tuần này: 1 ngày
    expect(weeksMet(h, on("01", "02", "03", "04", "05", "08", "14", "16", "18", "21"), month, today)).toEqual({ met: 2, weeks: 3 });
    expect(weeksMet(h, on("14", "15", "16", "20", "21", "22"), { start: "2026-12-14", end: "2026-12-27" }, "2026-12-23")).toEqual({ met: 1, weeks: 1 });
  });

  it("periodTitle", () => {
    const title = (level: "week" | "month" | "quarter" | "year", key: string) => periodTitle(parsePeriod(level, key)!, today);
    expect(title("week", "2026-W52")).toBe("Tuần này");
    expect(title("week", "2026-W51")).toBe("Tuần 14–20/12");
    expect(title("week", "2026-W53")).toBe("Tuần 28/12–3/1");
    expect(title("month", "2026-12")).toBe("Tháng 12");
    expect(title("month", "2025-03")).toBe("Tháng 3/2025");
    expect(title("quarter", "2026-Q4")).toBe("Quý 4");
    expect(title("quarter", "2025-Q1")).toBe("Quý 1/2025");
    expect(title("year", "2025")).toBe("Năm 2025");
  });
});

describe("trùng tên, thứ tự", () => {
  it("nameClash: chỉ khi trùng tên và trùng tháng", () => {
    const list = [habit("Chạy", { to: "2026-11-10" })];
    expect(nameClash(list, "chạy", { from: "2026-11-20", to: null })?.id).toBe("Chạy");
    expect(nameClash(list, "Chạy", { from: "2026-12-01", to: null })).toBeUndefined();
    expect(nameClash(list, "Chạy", { from: "2026-01-01", to: "2026-09-30" })).toBeUndefined();
    expect(nameClash(list, "Chạy", list[0], "Chạy")).toBeUndefined(); // chính nó
  });

  it("reorder: chỉ trả các số thứ tự phải đổi", () => {
    const list = [habit("A", { order: 1 }), habit("B", { order: 2 }), habit("C", { order: 3 })];
    expect(reorder(list, "C", "B")).toEqual([{ id: "C", order: 2 }, { id: "B", order: 3 }]);
    expect(reorder(list, "A", "C").map((x) => x.id)).toEqual(["B", "C", "A"]);
    expect(reorder(list, "A", "không có")).toEqual([]);
  });
});

describe("vài ngày mỗi tuần", () => {
  const gym = { id: "g", name: "Tập gym", from: "2026-12-01", to: null, order: 1, perWeek: 3 };
  const on = (...days: string[]) => Object.fromEntries(days.map((d) => [d, ["Tập gym"]]));

  it("đủ số ngày định làm là 100%, ngày nghỉ không phải lỡ", () => {
    expect(habitPeriodPct(gym, on("2026-12-14", "2026-12-16", "2026-12-18"), "2026-12-14", "2026-12-20", "2026-12-22")).toEqual({ pct: 100, count: 3, tracked: 3 });
    expect(habitPeriodPct(gym, on("2026-12-14"), "2026-12-14", "2026-12-20", "2026-12-22")).toEqual({ pct: 33, count: 1, tracked: 3 });
    // Làm dư vẫn là 100
    expect(habitPeriodPct(gym, on("2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"), "2026-12-14", "2026-12-20", "2026-12-22")?.pct).toBe(100);
  });
  it("tháng: tính theo số ngày đã qua", () => {
    expect(rangeStats([gym], on("2026-12-02"), Array.from({ length: 14 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`), "2026-12-22")[0]).toMatchObject({ count: 1, tracked: 6 });
  });
  it("đếm trong tuần", () => {
    expect(weekCount("Tập gym", on("2026-12-20", "2026-12-21", "2026-12-22"), "2026-12-22")).toBe(2);
  });
  it("đọc từ tên", () => {
    expect(readPerWeek("Tập gym 3 buổi/tuần")).toEqual({ name: "Tập gym", perWeek: 3 });
    expect(readPerWeek("Gọi về nhà 2 lần mỗi tuần")).toEqual({ name: "Gọi về nhà", perWeek: 2 });
    expect(readPerWeek("Đọc sách 7 ngày một tuần")).toEqual({ name: "Đọc sách", perWeek: null });
    expect(readPerWeek("Đọc sách 20 phút")).toEqual({ name: "Đọc sách 20 phút", perWeek: undefined });
  });
});
