import { describe, expect, it } from "vitest";
import { cleanEmail, emailProblem, passwordProblem } from "./sign-up";

describe("đăng ký (SPEC.md mục 4)", () => {
  it("email: bỏ khoảng trắng và chữ hoa, chặn địa chỉ sai", () => {
    expect(cleanEmail("  An@Example.com ")).toBe("an@example.com");
    expect(cleanEmail(null)).toBe("");
    expect(emailProblem("an@example.com")).toBeNull();
    for (const bad of ["", "an", "an@", "an@x", "a b@x.vn", `${"a".repeat(200)}@x.vn`]) expect(emailProblem(bad)).not.toBeNull();
  });

  it("mật khẩu: đủ dài là được, chặn cái dễ đoán", () => {
    expect(passwordProblem("tre xanh ven song", "an@example.com")).toBeNull();
    for (const bad of ["ngan", "12345678", "Password", "aaaaaaaaaa", "an@example.com", "x".repeat(201)]) expect(passwordProblem(bad, "an@example.com")).not.toBeNull();
    expect(passwordProblem("nguyenvana", "nguyenvana@example.com")).not.toBeNull();
  });
});
