import { describe, expect, it } from "vitest";
import { mergeText } from "./merge-text";

describe("mergeText", () => {
  it("chỉ một bên sửa thì lấy bên đó, kể cả xoá hết", () => {
    expect(mergeText("a", "a", "a b")).toBe("a b");
    expect(mergeText("a", "a c", "a")).toBe("a c");
    expect(mergeText("a", "", "a")).toBe("");
    expect(mergeText("a", "a", "")).toBe("");
  });
  it("hai máy cùng viết vào ô trống thì giữ cả hai", () => {
    expect(mergeText("", "chữ B", "chữ A")).toBe("chữ A\n\nchữ B");
  });
  it("cùng viết tiếp vào bản cũ", () => {
    expect(mergeText("sáng họp", "sáng họp, chiều chạy", "sáng họp, trưa ngủ")).toBe("sáng họp, trưa ngủ\n, chiều chạy");
  });
  it("gõ tiếp trong lúc chờ bản đã ghép về: không lặp đoạn", () => {
    expect(mergeText("xyz", "xyz thêm", "abc\n\nxyz")).toBe("abc\n\nxyz thêm");
  });
  it("gửi lại một bản đã tới nơi thì không nhân đôi", () => {
    expect(mergeText("", "xyz", "xyz")).toBe("xyz");
    expect(mergeText("", "xyz thêm", "xyz")).toBe("xyz thêm");
  });
  it("chữ có ký tự đặc biệt của replace vẫn nguyên", () => {
    expect(mergeText("giá", "giá $& $1", "ghi: giá ạ")).toBe("ghi: giá $& $1 ạ");
  });
});
