import { describe, expect, it } from "vitest";
import { goalMark } from "./goal-mark";

const [yes, no] = [{ done: true }, { done: false }];
const show = (...a: Parameters<typeof goalMark>) => {
  const m = goalMark(...a);
  return m && [m.big + m.small, m.note].filter(Boolean).join(", ");
};
const habit = (pct: number | null) => [{ kind: "habit" as const, habit: "Đọc sách", pct, threshold: 80 }];

describe("con số ở lề mục tiêu", () => {
  it("đếm việc và mục tiêu nhỏ hơn", () => {
    expect(show({ done: false }, [yes, no, no])).toBe("1/3");
    expect(show({ done: false }, [no])).toBe("0/1");
    expect(show({ done: false, autoDone: true }, [yes, yes])).toBe("2/2");
  });
  it("chưa có gì để tính thì không có số", () => {
    expect(show({ done: false }, [])).toBeNull();
  });
  it("theo thói quen, không ghi 0%", () => {
    expect(show({ done: false, auto: habit(67) }, [yes])).toBe("67%, cần 80%");
    expect(show({ done: false, auto: habit(0) }, [])).toBe("0, cần 80%");
    expect(show({ done: false, auto: habit(null) }, [])).toBe("0, cần 80%");
  });
  it("tích tay khi con số chưa đủ thì ghi Xong", () => {
    expect(show({ done: true }, [])).toBe("Xong");
    expect(show({ done: true }, [yes, no])).toBe("Xong");
    expect(show({ done: true }, [yes, yes])).toBe("2/2");
    expect(show({ done: true, auto: habit(40) }, [])).toBe("Xong");
  });
});
