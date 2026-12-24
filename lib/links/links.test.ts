import { describe, expect, it } from "vitest";
import type { Goal } from "@/lib/goals";
import type { DailyLog, Habit, Knowledge, Task } from "@/lib/types";
import { buildIndex, buildItem, type LinkData } from "./item";
import { canMention, mentionKey, mentionsIn, renameMention, splitMentions } from "./mentions";
import { itemRef, parseRef } from "./types";

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const task = (n: number, title: string, p: Partial<Task> = {}): Task => ({
  id: uid(n), title, project: null, status: "Chưa làm", priority: null, deadline: null, note: "", plannedOn: null, doneOn: null, topOn: null, createdTime: "2026-12-01T00:00:00.000Z", goalIds: [], ...p,
});
const goal = (n: number, title: string, p: Partial<Goal> = {}): Goal => ({
  id: uid(n), title, level: "week", start: "2026-12-21", type: "Thường", done: false, habitId: null, threshold: null, taskIds: [], parentId: null, ...p,
});
const note = (n: number, title: string, p: Partial<Knowledge> = {}): Knowledge => ({
  id: uid(n), title, field: null, level: "Mới học", summary: "", source: null, learnedOn: "2026-12-20", createdTime: "2026-12-20T03:00:00.000Z", related: [], ...p,
});
const habit = (n: number, name: string): Habit => ({ id: uid(n), name, from: "2026-10-01", to: null, order: n });
const log = (date: string, p: Partial<DailyLog> = {}): DailyLog => ({ id: date, title: date, date, done: "", dropped: "", learned: "", tomorrowTop3: "", exercised: false, habits: [], ...p });
const data = (p: Partial<LinkData> = {}): LinkData => ({ tasks: [], goals: [], notes: [], habits: [], projects: [], fields: [], logs: [], reflections: [], today: "2026-12-22", ...p });

describe("parseRef", () => {
  it("đọc đúng loại, từ chối loại lạ, id sai, ngày không có thật", () => {
    expect(parseRef(`task:${uid(1)}`)).toEqual({ kind: "task", id: uid(1) });
    expect(parseRef("project:Đồ án: phần 2")).toEqual({ kind: "project", id: "Đồ án: phần 2" });
    expect(parseRef("day:2026-12-22")).toEqual({ kind: "day", id: "2026-12-22" });
    for (const bad of ["day:2026-02-30", "task:1", "task", ":x", "user:abc", "name: ", `name:${"a".repeat(301)}`, null, 5, ""]) expect(parseRef(bad)).toBeNull();
  });
});

describe("nhắc tên", () => {
  it("tách chữ và tên, giữ nguyên phần còn lại", () => {
    expect(splitMentions("Đọc [[Bộ lọc Kalman]] rồi [[ PID ]].")).toEqual([{ text: "Đọc " }, { mention: "Bộ lọc Kalman" }, { text: " rồi " }, { mention: "PID" }, { text: "." }]);
    expect(splitMentions("không [[có\nxuống dòng]] [[]] [x]")).toEqual([{ text: "không [[có\nxuống dòng]] [[]] [x]" }]);
  });
  it("so tên không phân biệt hoa thường, có phân biệt dấu", () => {
    expect(mentionKey("  Đồ  ÁN ")).toBe("đồ án");
    expect(mentionKey("do an")).not.toBe(mentionKey("Đồ án"));
    expect(mentionKey("Đồ án".normalize("NFD"))).toBe(mentionKey("Đồ án"));
  });
  it("đổi tên chỉ sửa trong ngoặc, không hiểu ký tự đặc biệt là regex hay $", () => {
    expect(renameMention("a+b [[A+B]] [[a+bc]]", "a+b", "$& C++")).toBe("a+b [[$& C++]] [[a+bc]]");
    expect(mentionsIn("[[A]] [[a]] [[b]]")).toEqual(["a", "b"]);
    expect(canMention("Mảng a[0]")).toBe(false);
    expect(canMention("Đồ án")).toBe(true);
  });
});

describe("buildIndex", () => {
  it("thứ tự ưu tiên: ghi chú, mục tiêu kỳ mới, việc mở, việc xong, thói quen, dự án, lĩnh vực", () => {
    const d = data({
      tasks: [task(1, "xong", { status: "Xong", doneOn: "2026-12-20" }), task(2, "mở")],
      goals: [goal(3, "cũ", { start: "2026-12-14" }), goal(4, "mới")],
      notes: [note(5, "ghi chú")], habits: [habit(6, "chạy")], projects: ["Đồ án"], fields: ["Nhúng"],
    });
    expect(buildIndex(d).map((i) => i.title)).toEqual(["ghi chú", "mới", "cũ", "mở", "xong", "chạy", "Đồ án", "Nhúng"]);
  });
});

describe("buildItem", () => {
  const week = goal(20, "Viết chương 3", { parentId: uid(21), taskIds: [uid(1), uid(2)] });
  const d = data({
    tasks: [
      task(1, "Vẽ sơ đồ", { project: "Đồ án", goalIds: [uid(20)], deadline: "2026-12-20", note: "xem [[Bộ lọc Kalman]]" }),
      task(2, "Đo dòng", { goalIds: [uid(20)], status: "Xong", doneOn: "2026-12-21" }),
      task(3, "Khác"),
    ],
    goals: [week, goal(21, "Xong đồ án", { level: "month", start: "2026-12-01", parentId: uid(22) }), goal(22, "Quý bốn", { level: "quarter", start: "2026-10-01", parentId: uid(99), habitId: uid(40), threshold: 80 })],
    notes: [note(30, "Bộ lọc Kalman", { field: "Nhúng", related: [uid(31)], summary: "tự nhắc [[Bộ lọc Kalman]]" }), note(31, "PID"), note(32, "Cùng ngày")],
    habits: [habit(40, "Đọc sách")],
    projects: ["Đồ án"],
    fields: ["Nhúng"],
    logs: [log("2026-12-21", { learned: `${"chữ ".repeat(60)}học [[bộ lọc kalman]] xong`, habits: ["Đọc sách"] }), log("2026-12-20", { habits: ["Đọc sách"] })],
    reflections: [{ id: "r", level: "week", start: "2026-12-14", wentWell: "hiểu [[Bộ lọc Kalman]]", lesson: "", grateful: "", nextFocus: "", motto: "" }],
  });
  const rows = (ref: string, title: string) => buildItem(ref, d)?.sections.find((s) => s.title === title)?.rows ?? null;

  it("việc: mục tiêu của nó; chọn được mọi mục tiêu đang chạy, tuần đứng trước", () => {
    const it = buildItem(`task:${uid(1)}`, d)!;
    expect(it.chain.map((c) => [c.title, c.hint])).toEqual([["Viết chương 3", "Tuần 21–27/12"]]);
    expect(it.facts).toEqual([]);
    expect(it.sections).toEqual([]);
    expect(it.options.goals.map((g) => `${g.title} · ${g.hint}`)).toEqual(["Viết chương 3 · Tuần 21–27/12", "Xong đồ án · Tháng 12/2026", "Quý bốn · Quý 4/2026"]);
    expect(buildItem(`task:${uid(2)}`, d)!.facts).toEqual([{ label: "Xong ngày", value: "Thứ Hai, 21/12/2026", ref: "day:2026-12-21" }]);
  });

  it("việc: mục tiêu đã xong hay của kỳ khác chỉ còn khi việc đang gắn với nó", () => {
    const old = goal(23, "Tuần trước", { start: "2026-12-14" });
    const more = { ...d, goals: [...d.goals, old, goal(24, "Xong rồi", { done: true })] };
    const titles = (x: LinkData) => buildItem(`task:${uid(3)}`, x)!.options.goals.map((g) => g.title);
    expect(titles(more)).toEqual(["Viết chương 3", "Xong đồ án", "Quý bốn"]);
    expect(titles({ ...more, tasks: d.tasks.map((t) => (t.id === uid(3) ? { ...t, goalIds: [old.id] } : t)) })).toContain("Tuần trước");
  });

  it("mục tiêu: con, việc (chưa xong trước), cha chọn được, việc còn gắn được", () => {
    const it = buildItem(`goal:${uid(20)}`, d)!;
    expect(rows(it.ref, "Việc của mục tiêu này")?.map((r) => r.title)).toEqual(["Vẽ sơ đồ", "Đo dòng"]);
    expect(it.facts).toContainEqual({ label: "Tiến độ", value: "1/2" });
    expect(it.chain.map((c) => c.title)).toEqual(["Xong đồ án", "Quý bốn"]);
    expect(it.options.parents.map((p) => p.title)).toEqual(["Xong đồ án"]);
    expect(it.options.tasks.map((t) => t.title)).toEqual(["Khác"]);
    expect(rows(`goal:${uid(21)}`, "Mục tiêu nhỏ hơn")?.map((r) => r.title)).toEqual(["Viết chương 3"]);
  });

  it("mục tiêu: đo bằng thói quen, chia nhỏ xuống kỳ dưới", () => {
    const quarter = buildItem(`goal:${uid(22)}`, { ...d, goals: d.goals.map((g) => (g.id === uid(22) ? { ...g, auto: [{ kind: "habit", habit: "Đọc sách", count: 14, need: 25, most: 31 }] } : g)) })!;
    expect(quarter.facts).toContainEqual({ label: "Tiến độ", value: "14/25 ngày" });
    expect(quarter.options.habits.map((h) => h.id)).toEqual([uid(40)]);
    expect(quarter.smaller).toMatchObject({ level: "month", word: "tháng", defaultKey: "2026-12" });
    expect(quarter.smaller?.periods.map((p) => p.key)).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(buildItem(`goal:${uid(20)}`, d)!.smaller).toBeUndefined();
    // Thói quen dừng trước kỳ thì không chọn mới được, đang gắn thì vẫn còn trong danh sách
    const ended = { ...d, habits: d.habits.map((h) => ({ ...h, from: "2026-01-01", to: "2026-02-28" })) };
    expect(buildItem(`goal:${uid(20)}`, ended)!.options.habits).toEqual([]);
    expect(buildItem(`goal:${uid(22)}`, ended)!.options.habits).toHaveLength(1);
  });

  it("được nhắc trong: việc, nhật ký, nhìn lại, mới nhất trước, có đoạn chữ, không tính chính nó", () => {
    const back = rows(`note:${uid(30)}`, "Được nhắc tới ở")!;
    expect(back.map((r) => r.title)).toEqual(["Thứ Hai, 21/12/2026", "Nhìn lại Tuần 14–20/12", "Vẽ sơ đồ"]);
    expect(back[0].snippet).toContain("bộ lọc kalman");
    expect(back[0].snippet!.length).toBeLessThanOrEqual(142);
    expect(back[0].snippet).not.toContain("[[");
    expect(back[1].href).toBe("/goals?level=week&period=2026-W51");
    expect(rows(`note:${uid(30)}`, "Ghi chú liên quan")?.map((r) => r.title)).toEqual(["PID"]);
  });

  it("thói quen, dự án, lĩnh vực, ngày", () => {
    const h = buildItem(`habit:${uid(40)}`, d)!;
    expect(h.facts[0]).toEqual({ label: "Đã làm", value: "2/2 ngày gần đây" }); // tính từ lần tích đầu; hôm nay chưa tích thì chưa tính
    // Tạm dừng rồi thì những ngày sau đó không bị tính là lỡ
    const paused = { ...d, habits: d.habits.map((x) => (x.id === uid(40) ? { ...x, to: "2026-12-21" } : x)), today: "2026-12-30" };
    expect(buildItem(`habit:${uid(40)}`, paused)!.facts[0].value).toBe("2/2 ngày gần đây");
    expect(h.sections[0].rows.map((r) => r.title)).toEqual(["Quý bốn"]);
    expect(buildItem(`habit:${uid(40)}`, paused)!.facts.at(-1)).toEqual({ label: "Tạm nghỉ", value: "từ 21/12/2026" });
    // Đổi thứ tự bỏ qua thói quen đang tạm nghỉ
    const three = { ...d, habits: [habit(40, "Đọc sách"), { ...habit(41, "Chạy"), to: "2026-12-10" }, habit(42, "Thiền")] };
    expect(buildItem(`habit:${uid(40)}`, three)!.order).toEqual({ up: undefined, down: uid(42) });
    expect(buildItem(`habit:${uid(41)}`, three)!.order).toEqual({});
    expect(buildItem("project:Đồ án", d)?.sections[0].rows).toHaveLength(1);
    expect(buildItem("field:Nhúng", d)?.sections[0].rows[0].title).toBe("Bộ lọc Kalman");
    const day = buildItem("day:2026-12-21", d)!;
    expect(day.sections.map((s) => s.title)).toEqual(["Việc xong", "Thói quen đã làm"]);
    expect(day.log?.date).toBe("2026-12-21");
    expect(day.pageHref).toBe("/journal?month=2026-12#2026-12-21");
    expect(buildItem("day:2020-01-01", d)).toMatchObject({ log: null, sections: [], learned: [] });
  });

  it("ngày: từng dòng học được, dòng nào đã thành ghi chú thì có địa chỉ ghi chú", () => {
    const day = buildItem("day:2026-12-19", { ...d, logs: [log("2026-12-19", { learned: "- pid\n\nTụ lọc nguồn" })] })!;
    expect(day.learned).toEqual([{ line: "- pid", noteId: uid(31) }, { line: "Tụ lọc nguồn", noteId: null }]);
    expect(day.texts).toEqual([]);
  });

  it("tên: tìm theo ưu tiên; không có, sai dạng hay đã xoá → null", () => {
    expect(buildItem("name:bộ LỌC kalman", d)?.ref).toBe(`note:${uid(30)}`);
    expect(buildItem("name:vẽ sơ đồ", d)?.ref).toBe(`task:${uid(1)}`);
    for (const bad of ["name:không có", `task:${uid(77)}`, `goal:${uid(1)}`, "project:Lạ", "field:Đồ án", "day:2026-02-30", null]) expect(buildItem(bad, d)).toBeNull();
    const both = data({ tasks: [task(1, "Trùng")], notes: [note(2, "Trùng")] });
    expect(buildItem("name:trùng", both)?.ref).toBe(itemRef("note", uid(2)));
  });
});
