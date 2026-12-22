import { beforeEach, describe, expect, it } from "vitest";
import { cleanCode, isRecoveryCode, recoveryCode } from "./recovery";

const USER = "00000000-0000-4000-8000-000000000001";
const OTHER = "11111111-1111-4111-8111-111111111111";
const HASH = "scrypt$c2FsdA==$aGFzaA==$2";

beforeEach(() => {
  process.env.AUTH_SECRET = "test-secret-for-unit-tests-only-0123456789"; // chỉ dùng cho test
});

describe("mã lấy lại mật khẩu", () => {
  it("bốn nhóm bốn ký tự, không có chữ dễ nhầm", () => {
    expect(recoveryCode(USER, HASH)).toMatch(/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/);
  });

  it("gõ thường, thiếu gạch, thừa khoảng trắng, nhầm O/0 và I/L/1 vẫn nhận", () => {
    const code = recoveryCode(USER, HASH);
    const messy = ` ${code.toLowerCase().replace(/-/g, " ").replace(/0/g, "o").replace(/1/g, "l")} `;
    expect(isRecoveryCode(cleanCode(messy), USER, HASH)).toBe(true);
  });

  it("sai mã, của người khác, hoặc đã đổi mật khẩu thì không nhận", () => {
    const code = cleanCode(recoveryCode(USER, HASH));
    expect(isRecoveryCode(code, OTHER, HASH)).toBe(false);
    expect(isRecoveryCode(code, USER, "scrypt$moi$moi$2")).toBe(false);
    for (const bad of ["", "A", code.slice(1), `${code}0`]) expect(isRecoveryCode(bad, USER, HASH)).toBe(false);
  });

  it("đổi AUTH_SECRET thì mã cũ hết hiệu lực", () => {
    const code = cleanCode(recoveryCode(USER, HASH));
    process.env.AUTH_SECRET = "another-secret-for-unit-tests-only-987654321";
    expect(isRecoveryCode(code, USER, HASH)).toBe(false);
  });
});
