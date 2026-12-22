// Con số tiến độ ở lề của một mục tiêu (DESIGN.md → Lề số). Hàm thuần, dùng cho cả mục tiêu của kỳ lẫn mục tiêu nhỏ hơn.

import type { Goal } from "@/lib/goals";

type Step = { done: boolean };

/** `big` + `small`: "1" + "/5", "67" + "%". `text`: câu đọc cho trình đọc màn hình. */
export type GoalMark = { big: string; small: string; note?: string; text: string };

/**
 * Gắn thói quen thì theo % số ngày; còn lại đếm việc và mục tiêu nhỏ hơn đã xong. Mục tiêu đã xong mà con số chưa đủ (tích tay)
 * thì ghi "Xong". Chưa có gì để tính thì null.
 */
export function goalMark(goal: Pick<Goal, "done" | "autoDone" | "auto">, steps: readonly Step[]): GoalMark | null {
  const habit = goal.auto?.find((a) => a.kind === "habit");
  if (habit && !goal.done) {
    const need = `cần ${habit.threshold}%`;
    return habit.pct ? { big: `${habit.pct}`, small: "%", note: need, text: `${habit.habit} ${habit.pct}% số ngày, ${need}` } : { big: "0", small: "", note: need, text: `${habit.habit}, ${need} số ngày` };
  }
  const n = steps.length;
  const done = steps.filter((s) => s.done).length;
  if ((goal.done || goal.autoDone) && (n === 0 || done < n)) return { big: "Xong", small: "", text: "đã xong" };
  return n ? { big: `${done}`, small: `/${n}`, text: `xong ${done} trên ${n}` } : null;
}
