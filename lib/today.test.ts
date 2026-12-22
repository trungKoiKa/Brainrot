import { describe, expect, it } from "vitest";
import type { Task } from "./types";
import { dayRows, planToday, sinceLabel, todayEmptyKind, tomorrowCandidates, topOf, upcomingDeadlines } from "./today";

const task = (id: string, o: Partial<Task> = {}): Task => ({
  id, title: id, project: null, status: "Chưa làm", priority: null, deadline: null, plannedOn: null, note: "",
  doneOn: null, topOn: null, createdTime: "2026-10-01T00:00:00.000Z", goalIds: [], ...o,
});
const today = "2026-10-22";
const tasks = [
  task("thap-som", { priority: "Thấp", deadline: "2026-10-23" }),
  task("cao-khong-han", { priority: "Cao" }),
  task("cao-han-xa", { priority: "Cao", deadline: "2026-12-06" }),
  task("cao-han-gan", { priority: "Cao", deadline: "2026-10-26" }),
  task("vua", { priority: "Vừa", deadline: "2026-10-20" }),
  task("xong", { priority: "Cao", deadline: "2026-10-22", status: "Xong" }),
  task("khong-uu-tien", { deadline: "2026-10-22" }),
];

describe("Hôm nay làm (SPEC.md mục 5.1)", () => {
  const ts = [
    task("lam-nay-thap", { plannedOn: today, priority: "Thấp" }),
    task("lam-nay-cao", { plannedOn: today, priority: "Cao" }),
    task("tre-2", { plannedOn: "2026-10-20" }),
    task("tre-1", { plannedOn: "2026-10-21", priority: "Cao" }),
    task("han-nay", { deadline: today }),
    task("han-nay-da-xep", { deadline: today, plannedOn: today }),
    task("han-nay-xep-mai", { deadline: today, plannedOn: "2026-10-23" }),
    task("xong", { plannedOn: today, status: "Xong" }),
    task("chua-xep", { priority: "Cao" }),
  ];

  it("3 nhóm, đúng thứ tự, task xong không hiện, mỗi task một nhóm", () => {
    const p = planToday(today, ts);
    expect(p.planned.map((t) => t.id)).toEqual(["lam-nay-cao", "lam-nay-thap", "han-nay-da-xep"]);
    expect(p.late.map((t) => [t.id, t.lateDays])).toEqual([["tre-2", 2], ["tre-1", 1]]);
    expect(p.due.map((t) => t.id)).toEqual(["han-nay", "han-nay-xep-mai"]);
    expect(p.suggest).toEqual([]);
  });

  it("không có gì → gợi ý 3 task ưu tiên cao nhất chưa xếp lịch", () => {
    expect(planToday(today, tasks.filter((t) => !t.deadline || t.deadline > today)).suggest.map((t) => t.id)).toEqual(["cao-han-gan", "cao-han-xa", "cao-khong-han"]);
  });

  it("quá hạn chót mà chưa xếp ngày → nằm trong nhóm tới hạn", () => {
    expect(planToday(today, [task("qua-han", { deadline: "2026-10-20" }), task("con-han", { deadline: "2026-10-23" })]).due.map((t) => t.id)).toEqual(["qua-han"]);
  });

  it("ngày mai: đã xếp ngày mai, việc hôm nay còn dở, rồi việc chưa xếp; bỏ việc xếp ngày khác và việc đã xong", () => {
    const ts2 = [
      task("a", { plannedOn: "2026-10-23" }),
      task("b", { priority: "Cao" }),
      task("c", { plannedOn: "2026-10-25" }),
      task("d", { plannedOn: today }),
      task("e", { plannedOn: today, status: "Xong", doneOn: today }),
    ];
    expect(tomorrowCandidates(today, ts2).map((t) => t.id)).toEqual(["a", "d", "b"]);
  });

  it("nhãn việc trễ", () => {
    expect(["2026-10-21", "2026-10-18"].map((d) => sinceLabel(d, today))).toEqual(["từ hôm qua", "từ 18/10"]);
  });
});

describe("deadline 14 ngày tới", () => {
  it("gồm quá hạn, bỏ Xong, bỏ quá 14 ngày, sắp theo deadline", () => {
    expect(upcomingDeadlines(today, tasks).map((t) => [t.id, t.daysLeft])).toEqual([
      ["vua", -2], ["khong-uu-tien", 0], ["thap-som", 1], ["cao-han-gan", 4],
    ]);
  });

  it("đúng ngưỡng 14 ngày thì có, 15 thì không", () => {
    const ts = [task("d14", { deadline: "2026-11-05" }), task("d15", { deadline: "2026-11-06" })];
    expect(upcomingDeadlines(today, ts).map((t) => t.id)).toEqual(["d14"]);
  });
});

describe("Hôm nay trống (critique 06/11/2026)", () => {
  it("phân biệt kho trống, xong hết, còn việc đã xếp ngày khác", () => {
    expect(todayEmptyKind([])).toBe("no-tasks");
    expect(todayEmptyKind([task("a", { status: "Xong" })])).toBe("all-done");
    expect(todayEmptyKind([task("a", { status: "Xong" }), task("b", { plannedOn: "2026-10-30" })])).toBe("scheduled-later");
  });
});

describe("dayRows: danh sách và số đếm của màn Hôm nay", () => {
  const done = { status: "Xong" as const, doneOn: today };
  const ids = (l: ReturnType<typeof dayRows>) => l.rows.map((r) => r.task.id);

  it("việc xong hôm nay ở nguyên chỗ và được đếm; việc xong từ trước thì không hiện", () => {
    const l = dayRows(today, [
      task("tre", { plannedOn: "2026-10-20", ...done }),
      task("a", { plannedOn: today }),
      task("b", { plannedOn: today, topOn: today, ...done }),
      task("cu", { plannedOn: "2026-10-20", status: "Xong", doneOn: "2026-10-20" }),
      task("mai", { plannedOn: "2026-10-23" }),
    ]);
    expect(ids(l)).toEqual(["b", "tre", "a"]);
    expect([l.done, l.total, l.suggesting]).toEqual([2, 3, false]);
    expect(l.rows[0].task.status).toBe("Xong");
  });

  it("việc chưa xếp ngày mà xong hôm nay vẫn được tính", () => {
    const l = dayRows(today, [task("a", { plannedOn: today }), task("x", done), task("y")]);
    expect(ids(l)).toEqual(["a", "x"]);
    expect([l.done, l.total]).toEqual([1, 2]);
  });

  it("chưa xếp việc nào → gợi ý, không đếm việc gợi ý; tích một việc thì các việc còn lại vẫn đứng yên", () => {
    const l = dayRows(today, [task("a"), task("b"), task("c"), task("d")]);
    expect([ids(l), l.suggesting, l.total]).toEqual([["a", "b", "c"], true, 0]);
    const l2 = dayRows(today, [task("a"), task("b", done), task("c"), task("d")]);
    expect([ids(l2), l2.suggesting, l2.done, l2.total]).toEqual([["a", "b", "c"], true, 1, 1]);
  });

  it("xong hết các việc gợi ý → gợi ý việc tiếp theo; không còn việc nào thì thôi gợi ý", () => {
    const l = dayRows(today, [task("a", done), task("b", done), task("c", done), task("d")]);
    expect([ids(l), l.suggesting, l.total]).toEqual([["d", "a", "b", "c"], true, 3]);
    const l2 = dayRows(today, [task("a", done)]);
    expect([ids(l2), l2.suggesting, l2.done, l2.total]).toEqual([["a"], false, 1, 1]);
    expect(dayRows(today, []).rows).toEqual([]);
  });
});

describe("3 việc hôm nay (SPEC.md mục 12.1)", () => {
  const T = "2026-11-19";
  it("việc gắn sao hôm nay nằm ở 3 việc, không lặp ở Hôm nay làm; sao ngày cũ không tính", () => {
    const tasks = [
      task("a", { plannedOn: T, topOn: T }),
      task("b", { plannedOn: T }),
      task("c", { plannedOn: "2026-11-18", topOn: "2026-11-18" }),
      task("d", { plannedOn: T, topOn: T, status: "Xong", doneOn: T }),
    ];
    expect(topOf(T, tasks).map((t) => t.id).sort()).toEqual(["a", "d"]);
    const p = planToday(T, tasks);
    expect(p.planned.map((t) => t.id)).toEqual(["b"]);
    expect(p.late.map((t) => t.id)).toEqual(["c"]); // mất sao, vẫn ở mục trễ để chọn lại
  });
});
