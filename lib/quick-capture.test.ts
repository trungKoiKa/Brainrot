import { describe, expect, it } from "vitest";
import { MAX_LOG, parseDailyLog } from "./quick-capture";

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
