import { describe, expect, it } from "vitest";
import { MAX_TEXT } from "./quick-capture";
import { parseReflection, REFLECTION_QUESTIONS } from "./reflections";

describe("Nhìn lại (SPEC.md mục 5.3)", () => {
  it("chỉ hỏi hai câu; lưu lại thì hai câu cũ và châm ngôn giữ nguyên", () => {
    expect(REFLECTION_QUESTIONS.filter((q) => !q.old).map((q) => q.key)).toEqual(["wentWell", "lesson"]);
    const saved = { wentWell: "cũ", lesson: "bài học", grateful: "gia đình", nextFocus: "ngủ sớm", motto: "Đều đặn" };
    expect(parseReflection({ ...saved, wentWell: "mới" }, "year")).toEqual({ ok: true, data: { ...saved, wentWell: "mới" } });
  });

  it("parseReflection: chuẩn hóa xuống dòng, châm ngôn chỉ cấp Năm, giới hạn độ dài", () => {
    expect(parseReflection({ wentWell: "a\r\nb ", motto: "Sống kỷ luật" }, "month")).toEqual({
      ok: true,
      data: { wentWell: "a\nb", lesson: "", grateful: "", nextFocus: "", motto: "" },
    });
    expect(parseReflection({ motto: "Sống\nkỷ luật" }, "year")).toMatchObject({ ok: true, data: { motto: "Sống kỷ luật" } });
    expect(parseReflection({ lesson: "x".repeat(MAX_TEXT + 1) }, "week").ok).toBe(false);
    expect(parseReflection({ motto: "x".repeat(301) }, "year").ok).toBe(false);
  });
});
