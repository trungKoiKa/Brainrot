import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { EditTaskForm } from "@/components/tasks/task-forms";
import { createGoal } from "./db/goals";
import { DEFAULT_USER_ID } from "./db/schema";
import { createTask, listTasks, reopenTask, updateTask } from "./db/tasks";
import { createTestDb } from "./db/test-db";
import { MAX_TEXT } from "./quick-capture";
import { parseTaskInput, parseTaskUpdate } from "./task-form";

// Form gọi Server Action và ô ghi chú đọc danh sách mục qua server: thay bằng hàm rỗng, chỉ cần HTML của form
vi.mock("@/app/actions/tasks", () => ({}));
vi.mock("@/components/links/mention-textarea", () => ({ MentionTextarea: (p: object) => createElement("textarea", p) }));

const PROJECTS = ["Đồ án", "Học AI"];

const form = (entries: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
};

describe("parseTaskInput", () => {
  it("chỉ có tên → các trường khác null", () => {
    expect(parseTaskInput(form({ title: "  Viết chương 3 \n ", project: "", priority: "", deadline: "" }), PROJECTS)).toEqual({
      ok: true,
      data: { title: "Viết chương 3", project: null, priority: null, deadline: null, plannedOn: null },
    });
  });
  it("đủ trường hợp lệ", () => {
    expect(parseTaskInput(form({ title: "A", project: "Đồ án", priority: "Cao", deadline: "2026-11-08" }), PROJECTS)).toEqual({
      ok: true,
      data: { title: "A", project: "Đồ án", priority: "Cao", deadline: "2026-11-08", plannedOn: null },
    });
  });
  it("tên trống / quá dài → lỗi", () => {
    expect(parseTaskInput(form({ title: "  " }), PROJECTS).ok).toBe(false);
    expect(parseTaskInput(form({ title: "x".repeat(MAX_TEXT + 1) }), PROJECTS).ok).toBe(false);
  });
  it("dự án lạ, ưu tiên lạ, ngày sai → lỗi", () => {
    expect(parseTaskInput(form({ title: "A", project: "Dự án mới" }), PROJECTS).ok).toBe(false);
    expect(parseTaskInput(form({ title: "A", priority: "Gấp" }), PROJECTS).ok).toBe(false);
    expect(parseTaskInput(form({ title: "A", deadline: "2026-02-30" }), PROJECTS).ok).toBe(false);
    expect(parseTaskInput(form({ title: "A", deadline: "08/11/2026" }), PROJECTS).ok).toBe(false);
    // Ngày làm (SPEC.md mục 5.2)
    expect(parseTaskInput(form({ title: "A", plannedOn: "2026-10-28" }), PROJECTS)).toMatchObject({ ok: true, data: { plannedOn: "2026-10-28" } });
    expect(parseTaskInput(form({ title: "A", plannedOn: "2026-13-01" }), PROJECTS).ok).toBe(false);
  });
});

describe("parseTaskUpdate", () => {
  it("đọc trạng thái và ghi chú nhiều dòng", () => {
    expect(parseTaskUpdate(form({ title: "A", status: "Đang làm", note: "dòng 1\r\ndòng 2" }), PROJECTS)).toEqual({
      ok: true,
      data: { title: "A", project: null, priority: null, deadline: null, plannedOn: null, status: "Đang làm", note: "dòng 1\ndòng 2" },
    });
  });
  it("không cho đặt Xong qua form sửa", () => {
    expect(parseTaskUpdate(form({ title: "A", status: "Xong" }), PROJECTS).ok).toBe(false);
  });
  it("ghi chú quá 2000 ký tự → lỗi", () => {
    const r = parseTaskUpdate(form({ title: "A", status: "Chưa làm", note: "x".repeat(MAX_TEXT + 1) }), PROJECTS);
    expect(!r.ok && r.error).toContain("Ghi chú");
  });
});

/** Đọc các ô có `name` trong HTML của form, như trình duyệt làm khi gửi. */
function submitted(html: string): FormData {
  const f = new FormData();
  const attr = (tag: string, name: string) => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1];
  for (const [tag] of html.matchAll(/<input[^>]*>/g)) if (attr(tag, "name")) f.set(attr(tag, "name")!, attr(tag, "value") ?? "");
  for (const [, tag, body] of html.matchAll(/(<select[^>]*>)(.*?)<\/select>/g)) {
    const chosen = [...body.matchAll(/<option[^>]*>/g)].map((m) => m[0]).find((o) => o.includes(" selected"));
    if (attr(tag, "name")) f.set(attr(tag, "name")!, chosen ? (attr(chosen, "value") ?? "") : "");
  }
  for (const [, tag, body] of html.matchAll(/(<textarea[^>]*>)(.*?)<\/textarea>/g)) if (attr(tag, "name")) f.set(attr(tag, "name")!, body);
  return f;
}

describe("form sửa việc giữ các giá trị không còn trên giao diện (v3)", () => {
  it("sửa tên không đổi priority, status, dự án, ngày, ghi chú và mục tiêu", async () => {
    const { db, close } = await createTestDb();
    try {
      const me = DEFAULT_USER_ID;
      const goalId = await createGoal(db, me, "quarter", "2026-10-01", "Mục tiêu quý", "Thường");
      const id = await createTask(db, me, { title: "Tên cũ", project: "Đồ án", priority: "Cao", deadline: "2026-12-30", plannedOn: "2026-12-24", goalId });
      await reopenTask(db, me, id, "Đang làm");
      const read = async () => (await listTasks(db, me)).find((t) => t.id === id)!;
      const before = await read();
      expect(before).toMatchObject({ status: "Đang làm", priority: "Cao", goalIds: [goalId] });

      const html = renderToStaticMarkup(createElement(EditTaskForm, { task: before, projects: PROJECTS, goals: [], onClose: () => {} }));
      const f = submitted(html);
      f.set("title", "Tên mới");
      const parsed = parseTaskUpdate(f, PROJECTS, [goalId]);
      expect(parsed.ok).toBe(true);
      if (parsed.ok) await updateTask(db, me, id, parsed.data);

      expect(await read()).toEqual({ ...before, title: "Tên mới" });
    } finally {
      await close();
    }
  }, 30_000);
});
