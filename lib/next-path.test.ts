import { describe, expect, it } from "vitest";
import { HOME_PATH, logInHref, safeNextPath, signUpHref } from "./next-path";

describe("safeNextPath", () => {
  it("giữ đường dẫn trong app kèm query", () => {
    expect(safeNextPath("/goals?level=week")).toBe("/goals?level=week");
    expect(safeNextPath("/tasks")).toBe("/tasks");
    expect(safeNextPath("/today?xem=task%3A0b6f1c2e-8a3d-4f5e-9b1a-2c3d4e5f6a7b")).toBe("/today?xem=task%3A0b6f1c2e-8a3d-4f5e-9b1a-2c3d4e5f6a7b");
  });

  it("chặn chuyển hướng ra ngoài và giá trị lạ", () => {
    for (const bad of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "/\t/evil.example",
      "/\n/evil.example",
      "/ /evil.example",
      "/%09/evil.example".replace("%09", "\t"),
      "/.//evil.example",
      "/..//evil.example",
      "/a/..//evil.example",
      "/%2e//evil.example",
      "/x/%2e%2e//evil.example/today",
      "tasks",
      "",
      null,
      undefined,
      42,
    ]) {
      expect(safeNextPath(bad)).toBe(HOME_PATH);
    }
  });

  it("/ và /login về trang mặc định", () => {
    expect(safeNextPath("/")).toBe(HOME_PATH);
    expect(safeNextPath("/login?next=/x")).toBe(HOME_PATH);
  });
});

describe("link giữa Đăng nhập và Tạo tài khoản", () => {
  it("giữ trang đang định mở", () => {
    expect(signUpHref("/goals?level=week")).toBe("/signup?next=%2Fgoals%3Flevel%3Dweek");
    expect(logInHref("/tasks")).toBe("/login?next=%2Ftasks");
  });
  it("không mang theo trang mặc định hoặc địa chỉ lạ", () => {
    for (const next of [undefined, "", "/today", "//evil.example", ["/a", "/b"]]) expect(signUpHref(next)).toBe("/signup");
  });
});
