import { describe, expect, it } from "vitest";
import { goalMark } from "./goal-mark";

const [yes, no] = [{ done: true }, { done: false }];
const show = (...a: Parameters<typeof goalMark>) => {
  const m = goalMark(...a);
  return m && [m.big + m.small, m.note].filter(Boolean).join(", ");
};
const habit = (count: number) => [{ kind: "habit" as const, habit: "Đọc sách", count, need: 25, most: 31 }];

describe("con số ở lề mục tiêu", () => {
  it("đếm việc và mục tiêu nhỏ hơn", () => {
    expect(show({ done: false }, [yes, no, no])).toBe("1/3");
    expect(show({ done: false }, [no])).toBe("0/1");
    expect(show({ done: false, autoDone: true }, [yes, yes])).toBe("2/2");
  });
  it("chưa có gì để tính thì không có số", () => {
    expect(show({ done: false }, [])).toBeNull();
  });
  it("theo thói quen: số ngày đã làm trên số ngày cần", () => {
    expect(show({ done: false, auto: habit(14) }, [yes])).toBe("14/25, ngày");
    expect(show({ done: false, auto: habit(0) }, [])).toBe("0/25, ngày");
  });
  it("tích tay khi con số chưa đủ thì ghi Xong", () => {
    expect(show({ done: true }, [])).toBe("Xong");
    expect(show({ done: true }, [yes, no])).toBe("Xong");
    expect(show({ done: true }, [yes, yes])).toBe("2/2");
    expect(show({ done: true, auto: habit(40) }, [])).toBe("Xong");
  });
});
