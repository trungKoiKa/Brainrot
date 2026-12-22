// Liên kết, đổi tên chỗ nhắc, hộp ý tưởng (SPEC.md mục 13), chạy trên PGlite.
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Db } from "./client";
import { listAllDailyLogs, saveDailyLog } from "./daily-logs";
import { createGoal, listGoals, listReflections, saveReflection, trashGoal, updateGoal } from "./goals";
import { convertIdea, createIdea, deleteIdea, IDEA_GONE, listIdeas, restoreIdea, splitIdea, undoConvertIdea } from "./ideas";
import { createField, createNote, listKnowledge, renameField, updateNote } from "./knowledge";
import { loadIndex, loadLinkData } from "./links";
import { createProject, renameProject } from "./projects";
import { DEFAULT_USER_ID, users } from "./schema";
import { createTask, GOAL_GONE, listTasks, markTaskDone, patchTask, PROJECT_GONE } from "./tasks";
import { createTestDb } from "./test-db";
import { buildItem } from "@/lib/links/item";

let db: Db;
let close: () => Promise<void>;
let other: string;
const ME = DEFAULT_USER_ID;

beforeAll(async () => {
  ({ db, close } = await createTestDb());
  [{ id: other }] = await db.insert(users).values({ name: "Bạn", email: "ban3@example.com" }).returning({ id: users.id });
}, 30_000);
afterAll(() => close());
afterEach(() => vi.useRealTimers());

const newTask = (title: string, goalId?: string) => ({ title, project: null, priority: null, deadline: null, plannedOn: null, goalId });
const noteIn = (title: string, summary = "") => ({ title, field: null, level: "Mới học" as const, summary, source: null, learnedOn: null, related: [] });
const taskOf = async (id: string, who = ME) => (await listTasks(db, who)).find((t) => t.id === id)!;
const noteOf = async (id: string, who = ME) => (await listKnowledge(db, who)).find((n) => n.id === id)!;
const edit = (title: string, note: string) => ({ title, note });

describe("đổi tên thì chỗ nhắc đổi theo", () => {
  it("sửa ở việc, ghi chú, nhật ký, nhìn lại; không đụng chữ thường và người khác", async () => {
    const id = await createNote(db, ME, noteIn("Đệ quy (C++)"));
    const t = await createTask(db, ME, newTask("Ôn tập"));
    await patchTask(db, ME, t, edit("Ôn tập", "Đệ quy (C++) xem [[đệ quy (c++)]] và [[Đệ quy]]"));
    const n = await createNote(db, ME, noteIn("Khác", "[[Đệ quy (C++)]]"));
    await saveDailyLog(db, ME, "2026-12-01", { done: "[[Đệ quy (C++)]]", dropped: "", learned: "a [[Đệ quy (C++)]] b", exercised: null });
    await saveReflection(db, ME, "week", "2026-11-30", { wentWell: "", lesson: "[[Đệ quy (C++)]]", grateful: "", nextFocus: "", motto: "" });
    const theirs = await createNote(db, other, noteIn("Của bạn", "[[Đệ quy (C++)]]"));

    await updateNote(db, ME, id, noteIn("Đệ quy $1"));
    expect((await taskOf(t)).note).toBe("Đệ quy (C++) xem [[Đệ quy $1]] và [[Đệ quy]]");
    expect((await noteOf(n)).summary).toBe("[[Đệ quy $1]]");
    expect((await listAllDailyLogs(db, ME))[0]).toMatchObject({ done: "[[Đệ quy $1]]", learned: "a [[Đệ quy $1]] b" });
    expect((await listReflections(db, ME))[0].lesson).toBe("[[Đệ quy $1]]");
    expect((await noteOf(theirs, other)).summary).toBe("[[Đệ quy (C++)]]");
  });

  it("trùng tên, tên mới có ngoặc vuông, hoặc ô sẽ quá dài thì giữ nguyên", async () => {
    const a = await createTask(db, ME, newTask("Trùng tên"));
    const b = await createNote(db, ME, noteIn("trùng tên"));
    const long = await createNote(db, ME, noteIn("Dài", `[[Trùng tên]]${"x".repeat(1980)}`));
    const short = await createNote(db, ME, noteIn("Ngắn", "[[Trùng tên]]"));
    await patchTask(db, ME, a, edit("Tên khác hẳn", ""));
    expect((await noteOf(short)).summary).toBe("[[Trùng tên]]"); // còn ghi chú b mang tên này
    await updateNote(db, ME, b, noteIn("Mảng a[0]"));
    expect((await noteOf(short)).summary).toBe("[[Trùng tên]]");
    await updateNote(db, ME, b, noteIn("Trùng tên"));
    await updateNote(db, ME, b, noteIn("Một cái tên dài hơn hẳn"));
    expect((await noteOf(short)).summary).toBe("[[Một cái tên dài hơn hẳn]]");
    expect((await noteOf(long)).summary.startsWith("[[Trùng tên]]")).toBe(true);
  });

  it("mục tiêu, dự án, lĩnh vực cũng đổi theo", async () => {
    const g = await createGoal(db, ME, "week", "2026-12-21", "Mục tiêu A", "Thường");
    await createProject(db, ME, "Dự án A");
    await createField(db, ME, "Lĩnh vực A");
    const n = await createNote(db, ME, noteIn("Nhắc ba thứ", "[[Mục tiêu A]] [[Dự án A]] [[Lĩnh vực A]]"));
    const d = await loadLinkData(db, ME);
    expect(buildItem("name:Dự án A", d)?.kind).toBe("project");
    await updateGoal(db, ME, g, { title: "Mục tiêu B" });
    const { listProjectsWithCounts } = await import("./projects");
    const { listFieldsWithCounts } = await import("./knowledge");
    await renameProject(db, ME, (await listProjectsWithCounts(db, ME)).find((p) => p.name === "Dự án A")!.id, "Dự án B");
    await renameField(db, ME, (await listFieldsWithCounts(db, ME)).find((f) => f.name === "Lĩnh vực A")!.id, "Lĩnh vực B");
    expect((await noteOf(n)).summary).toBe("[[Mục tiêu B]] [[Dự án B]] [[Lĩnh vực B]]");
  });
});

describe("thêm và sửa việc", () => {
  it("thêm việc gắn sẵn mục tiêu; mục tiêu của người khác hoặc đã xoá thì không tạo việc", async () => {
    const g = await createGoal(db, ME, "week", "2026-12-21", "Có việc", "Thường");
    const id = await createTask(db, ME, newTask("Việc mới", g));
    expect((await taskOf(id)).goalIds).toEqual([g]);
    const theirs = await createGoal(db, other, "week", "2026-12-21", "Của bạn", "Thường");
    const before = (await listTasks(db, ME)).length;
    await expect(createTask(db, ME, newTask("Sai", theirs))).rejects.toThrow(GOAL_GONE);
    await trashGoal(db, ME, g, true);
    await expect(createTask(db, ME, newTask("Sai", g))).rejects.toThrow(GOAL_GONE);
    expect((await listTasks(db, ME)).length).toBe(before);
  });

  it("việc đã xong: sửa chữ giữ Ngày xong", async () => {
    const id = await createTask(db, ME, newTask("Xong rồi"));
    await markTaskDone(db, ME, id);
    const { doneOn } = await taskOf(id);
    await patchTask(db, ME, id, { title: "Xong hẳn", note: "ghi" });
    expect(await taskOf(id)).toMatchObject({ title: "Xong hẳn", note: "ghi", status: "Xong", doneOn });
    await expect(patchTask(db, other, id, { title: "x", note: "" })).rejects.toThrow();
  });

  it("sửa từng ô: ô không gửi giữ nguyên, null là bỏ, dự án phải là của mình", async () => {
    await createProject(db, ME, "Vườn");
    await createProject(db, other, "Của bạn");
    const id = await createTask(db, ME, { ...newTask("Tưới cây"), priority: "Cao", plannedOn: "2026-12-22" });
    await patchTask(db, ME, id, { project: "Vườn", deadline: "2026-12-25" });
    await patchTask(db, ME, id, { note: "sáng sớm" });
    expect(await taskOf(id)).toMatchObject({ title: "Tưới cây", project: "Vườn", deadline: "2026-12-25", note: "sáng sớm", priority: "Cao", plannedOn: "2026-12-22" });
    await expect(patchTask(db, ME, id, { project: "Của bạn", deadline: null })).rejects.toThrow(PROJECT_GONE);
    expect(await taskOf(id)).toMatchObject({ project: "Vườn", deadline: "2026-12-25" });
    await patchTask(db, ME, id, { project: null, deadline: null });
    expect(await taskOf(id)).toMatchObject({ project: null, deadline: null, note: "sáng sớm" });
    await patchTask(db, ME, id, {});
    await expect(patchTask(db, other, id, { deadline: "2026-12-30" })).rejects.toThrow();
  });

  it("Ngày xong đổi lúc 4:00 giờ Việt Nam", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    for (const [now, day] of [
      ["2026-12-22T17:00:00Z", "2026-12-22"], // 00:00 ngày 23
      ["2026-12-22T20:59:00Z", "2026-12-22"], // 03:59
      ["2026-12-22T21:00:00Z", "2026-12-23"], // 04:00
      ["2026-12-22T23:59:00Z", "2026-12-23"], // 06:59
    ]) {
      vi.setSystemTime(new Date(now));
      const id = await createTask(db, ME, newTask(`Lúc ${now}`));
      await markTaskDone(db, ME, id);
      expect((await taskOf(id)).doneOn).toBe(day);
    }
  });
});

describe("hộp ý tưởng", () => {
  const only = async (who = ME) => (await listIdeas(db, who))[0];

  it("chuyển thành việc một lần; bấm lần hai báo không còn; hoàn tác trả lại đúng ý tưởng", async () => {
    await createIdea(db, ME, "Làm app điểm danh");
    const idea = await only();
    const r = await convertIdea(db, ME, idea.id, "task");
    expect(await taskOf(r.id)).toMatchObject({ title: "Làm app điểm danh", note: "" });
    await expect(convertIdea(db, ME, idea.id, "task")).rejects.toThrow(IDEA_GONE);
    expect((await listTasks(db, ME)).filter((t) => t.title === "Làm app điểm danh")).toHaveLength(1);
    await undoConvertIdea(db, ME, "task", r.id, r.idea);
    expect(await listIdeas(db, ME)).toEqual([idea]);
    expect(await taskOf(r.id)).toBeUndefined();
    await deleteIdea(db, ME, idea.id);
  });

  it("ý tưởng dài hoặc nhiều dòng: dòng đầu làm tên, nguyên văn giữ lại", async () => {
    const text = `${"dài ".repeat(80)}\ndòng hai`;
    await createIdea(db, ME, text);
    const r = await convertIdea(db, ME, (await only()).id, "note");
    const n = await noteOf(r.id);
    expect(n.title.length).toBeLessThanOrEqual(200);
    expect(n.summary).toBe(text);
    expect(splitIdea("  một dòng ")).toEqual({ title: "một dòng", body: "" });
  });

  it("của người khác thì không xoá, không chuyển được; xoá rồi hoàn tác giữ nguyên", async () => {
    await createIdea(db, other, "Ý của bạn");
    const theirs = await only(other);
    await expect(convertIdea(db, ME, theirs.id, "task")).rejects.toThrow(IDEA_GONE);
    await expect(deleteIdea(db, ME, theirs.id)).rejects.toThrow(IDEA_GONE);
    const gone = await deleteIdea(db, other, theirs.id);
    expect(await listIdeas(db, other)).toEqual([]);
    await restoreIdea(db, other, gone);
    await restoreIdea(db, other, gone);
    expect(await listIdeas(db, other)).toEqual([theirs]);
  });
});

describe("tải dữ liệu liên kết", () => {
  it("chỉ có dữ liệu của mình; mục của người khác và mục tiêu đã xoá ra null", async () => {
    const theirs = await createTask(db, other, newTask("Bí mật"));
    const g = await createGoal(db, ME, "week", "2026-12-21", "Sẽ xoá", "Thường");
    await trashGoal(db, ME, g, true);
    const d = await loadLinkData(db, ME);
    expect(buildItem(`task:${theirs}`, d)).toBeNull();
    expect(buildItem("name:Bí mật", d)).toBeNull();
    expect(buildItem(`goal:${g}`, d)).toBeNull();
    expect((await loadIndex(db, ME)).some((i) => i.title === "Bí mật" || i.title === "Sẽ xoá")).toBe(false);
    expect((await listGoals(db, ME)).some((x) => x.id === g)).toBe(false);
  });
});
