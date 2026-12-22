import { describe, expect, it } from "vitest";
import { readOp, withHabitOps, withTaskOps, type Op } from "./sync";
import type { Task } from "./types";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const task = (n: number, extra: Partial<Task> = {}): Task => ({ id: id(n), title: `T${n}`, project: null, status: "Chưa làm", priority: null, deadline: null, note: "", plannedOn: null, doneOn: null, topOn: null, repeat: null, createdTime: "", goalIds: [], ...extra });
const add = (n: number, fields: Record<string, string>): Op => ({ k: "add", n: id(100 + n), id: id(n), fields });
const tick = (n: number, on: boolean): Op => ({ k: "tick", n: id(200 + n), id: id(n), title: "", on, day: "2026-12-23", status: "Đang làm" });

describe("thao tác chờ gửi", () => {
  it("hiện việc vừa thêm, vừa tích; server đã có rồi thì không thêm lần nữa", () => {
    const ops = [add(2, { title: "Mua pin", plannedOn: "2026-12-23", goal: id(9) }), tick(2, true), tick(1, true)];
    const list = withTaskOps([task(1)], ops);
    expect(list.map((t) => [t.title, t.status, t.doneOn, t.unsent])).toEqual([
      ["T1", "Xong", "2026-12-23", true],
      ["Mua pin", "Xong", "2026-12-23", true],
    ]);
    expect(list[1].goalIds).toEqual([id(9)]);
    expect(withTaskOps(list, ops)).toHaveLength(2);
    expect(withTaskOps([task(1)], [{ ...tick(1, true), sent: 5 }])[0].unsent).toBeFalsy();
    expect(withTaskOps([task(1, { status: "Xong", doneOn: "2026-12-22" })], [tick(1, false)])[0]).toMatchObject({ status: "Đang làm", doneOn: null });
    expect(withTaskOps([task(1)], [{ k: "drop", n: id(3), id: id(1) }])).toEqual([]);
    const same = [task(1)];
    expect(withTaskOps(same, [])).toBe(same);
  });

  it("thói quen", () => {
    const op: Op = { k: "habit", n: id(1), id: id(2), name: "Đọc", day: "2026-12-23", on: true };
    expect(withHabitOps({ "2026-12-23": ["Chạy"] }, [op])).toEqual({ "2026-12-23": ["Chạy", "Đọc"] });
    expect(withHabitOps({ "2026-12-23": ["Chạy", "Đọc"] }, [{ ...op, on: false }])).toEqual({ "2026-12-23": ["Chạy"] });
  });

  it("sai dạng thì không nhận", () => {
    expect(readOp(add(1, { title: "A", lạ: "x" }))).toMatchObject({ fields: { title: "A" } });
    for (const bad of [null, "x", {}, { ...tick(1, true), day: "2026-02-30" }, { ...tick(1, true), id: "abc" }, { ...tick(1, true), status: "Xong" }, add(1, { title: "" }), add(1, { title: "x".repeat(2001) }), { ...tick(1, true), k: "xoá" }])
      expect(readOp(bad)).toBeNull();
  });
});
