import { describe, expect, it } from "vitest";
import { MAX_TEXT } from "./quick-capture";
import { parseTaskPatch } from "./task-form";

describe("parseTaskPatch", () => {
  it("chỉ trả những ô có gửi, dọn khoảng trắng, bỏ ô lạ", () => {
    expect(parseTaskPatch({ title: "  Gọi\n mẹ " })).toEqual({ ok: true, data: { title: "Gọi mẹ" } });
    expect(parseTaskPatch({ note: " a\r\nb ", deadline: null, project: "Nhà", userId: "x", status: "Xong" })).toEqual({ ok: true, data: { note: "a\nb", deadline: null, project: "Nhà" } });
    expect(parseTaskPatch({})).toEqual({ ok: true, data: {} });
  });
  it("từ chối tên trống, quá dài, ngày không có thật, sai kiểu", () => {
    for (const bad of [null, "x", { title: " " }, { title: "a".repeat(MAX_TEXT + 1) }, { title: 5 }, { note: null }, { note: "a".repeat(MAX_TEXT + 1) }, { deadline: "2026-02-30" }, { deadline: "" }, { project: "" }, { project: 1 }]) {
      expect(parseTaskPatch(bad).ok).toBe(false);
    }
  });
});
