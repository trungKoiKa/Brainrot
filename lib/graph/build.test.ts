import { describe, expect, it } from "vitest";
import type { Goal } from "@/lib/goals";
import type { Habit, Knowledge, Task } from "@/lib/types";
import { buildGraph } from "./build";

const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [A, B, C, T1, T2, T3, W, M, OLD, H] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(uid);
const note = (id: string, title: string, field: string | null, related: string[] = [], summary = ""): Knowledge => ({
  id, title, field, related, summary, level: null, source: null, learnedOn: null, createdTime: "2026-12-01T00:00:00.000Z",
});
const task = (id: string, title: string, project: string | null, p: Partial<Task> = {}): Task => ({
  id, title, project, status: "Chưa làm", priority: null, deadline: null, note: "", plannedOn: null, doneOn: null, topOn: null, createdTime: "2026-12-01T00:00:00.000Z", goalIds: [], ...p,
});
const goal = (id: string, title: string, level: Goal["level"], start: string, p: Partial<Goal> = {}): Goal => ({
  id, title, level, start, type: "Thường", done: false, habitId: null, threshold: null, taskIds: [], parentId: null, ...p,
});
const habit: Habit = { id: H, name: "Đọc sách", from: "2026-10-01", to: null, order: 1 };

describe("buildGraph", () => {
  const g = buildGraph({
    notes: [note(A, "a", "CV", [B], "xem [[việc một]] và [[B]]"), note(B, "b", "CV", [A, C]), note(C, "c", null, [B])],
    tasks: [task(T1, "việc một", "Đồ án", { goalIds: [W] }), task(T2, "xong", "Đồ án", { status: "Xong", goalIds: [W] }), task(T3, "lẻ", null, { note: "[[Đồ án]] [[lẻ]] [[không có]]" })],
    goals: [goal(W, "tuần", "week", "2026-12-21", { parentId: M }), goal(M, "tháng", "month", "2026-12-01", { habitId: H }), goal(OLD, "cũ", "week", "2026-11-02")],
    habits: [habit, { ...habit, id: uid(11), name: "Không gắn" }],
    fields: ["CV", "Nhúng"],
    projects: ["Đồ án", "Học AI"],
    today: "2026-12-22",
  });
  const ids = (kind: string) => g.nodes.filter((n) => n.kind === kind).map((n) => n.id);
  const has = (a: string, b: string, kind: string) => g.links.filter((l) => l.kind === kind && ((l.source === a && l.target === b) || (l.source === b && l.target === a))).length;

  it("node: cụm có mục, mục tiêu kỳ chưa kết thúc, thói quen có mục tiêu, mọi ghi chú, việc chưa xong", () => {
    expect(ids("field")).toEqual(["field:CV"]);
    expect(ids("project")).toEqual(["project:Đồ án"]);
    expect(ids("goal")).toEqual([W, M]);
    expect(ids("habit")).toEqual([H]);
    expect(ids("note")).toEqual([A, B, C]);
    expect(ids("task")).toEqual([T1, T3]);
  });

  it("link thuộc về: lĩnh vực, dự án, mục tiêu, mục tiêu cha, thói quen", () => {
    for (const [a, b] of [[A, "field:CV"], [T1, "project:Đồ án"], [T1, W], [W, M], [M, H]]) expect(has(a, b, "belongs")).toBe(1);
  });

  it("link nhắc: liên quan tới và [[tên]], mỗi cặp một link, bỏ tên lạ và tự nhắc", () => {
    for (const [a, b] of [[A, B], [B, C], [A, T1], [T3, "project:Đồ án"]]) expect(has(a, b, "mention")).toBe(1);
    expect(g.links.filter((l) => l.kind === "mention")).toHaveLength(4);
  });

  it("mỗi node có địa chỉ mở ngăn chi tiết; giữ đủ danh sách để tính màu", () => {
    const ref = (id: string) => g.nodes.find((n) => n.id === id)?.ref;
    expect([ref(A), ref(T1), ref(W), ref("field:CV")]).toEqual([`note:${A}`, `task:${T1}`, `goal:${W}`, "field:CV"]);
    expect([g.fields, g.projects]).toEqual([["CV", "Nhúng"], ["Đồ án", "Học AI"]]);
  });

  it("bỏ link tới ghi chú không có trong danh sách", () => {
    expect(buildGraph({ notes: [note(A, "a", null, [uid(99)])], tasks: [], fields: [], projects: [], today: "2026-12-22" }).links).toEqual([]);
  });
});
