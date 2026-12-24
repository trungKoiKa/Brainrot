import { describe, expect, it } from "vitest";
import { MAX_LOG, MAX_TEXT, parseDailyLog, parseIdea } from "./quick-capture";

const form = (entries: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
};

describe("parseIdea", () => {
  it("cắt khoảng trắng, gộp nhiều dòng thành một", () => {
    expect(parseIdea(form({ idea: "  thử nấu\n món mới  " }))).toEqual({ ok: true, data: "thử nấu món mới" });
  });
  it("rỗng / quá dài → lỗi", () => {
    expect(parseIdea(form({ idea: "   " })).ok).toBe(false);
    expect(parseIdea(new FormData()).ok).toBe(false);
    expect(parseIdea(form({ idea: "x".repeat(MAX_TEXT + 1) })).ok).toBe(false);
  });
});

describe("parseDailyLog", () => {
  it("đọc ba ô, chuẩn hoá xuống dòng Windows; thứ lạ thành ô trống", () => {
    expect(parseDailyLog({ done: "Viết chương 2\r\n", dropped: 5, learned: "cách nấu phở" })).toEqual({ ok: true, data: { done: "Viết chương 2", dropped: "", learned: "cách nấu phở" } });
    expect(parseDailyLog(null)).toEqual({ ok: true, data: { done: "", dropped: "", learned: "" } });
  });
  it("một ô quá dài → lỗi nêu tên ô", () => {
    const r = parseDailyLog({ learned: "x".repeat(MAX_LOG + 1) });
    expect(!r.ok && r.error).toContain("Học được");
  });
});
