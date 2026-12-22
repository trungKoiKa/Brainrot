// Mục tiêu gắn với việc, dạng gọn để vẽ trên dòng việc (SPEC.md mục 13.1). Hàm thuần, dùng ở server.
import { goalChain, isGoalDone, type Goal } from "@/lib/goals";
import { periodLabel, periodOf } from "@/lib/period";

export type RowGoal = {
  id: string;
  title: string;
  /** "Tuần 52", "Tháng 12/2026" */
  period: string;
  level: Goal["level"];
  /** Kỳ của mục tiêu chứa hôm nay */
  current: boolean;
  done: boolean;
  /** Cha gần nhất (vd. mục tiêu tháng) */
  parent: { id: string; title: string } | null;
  /** % thói quen gắn với mục tiêu và ngưỡng cần đạt; chỉ có khi mục tiêu đã qua `resolveGoals` */
  habit: { name: string; pct: number; threshold: number } | null;
};

export function rowGoals(goals: Goal[], today: string): RowGoal[] {
  return goals
    .filter((g) => g.title.trim())
    .map((g) => {
      const [parent] = goalChain(goals, g.id);
      const habit = g.auto?.find((a) => a.kind === "habit");
      return {
        id: g.id,
        title: g.title,
        period: periodLabel(periodOf(g.level, g.start)).split(" · ")[0],
        level: g.level,
        current: periodOf(g.level, today).start === g.start,
        done: isGoalDone(g),
        parent: parent ? { id: parent.id, title: parent.title } : null,
        habit: habit && habit.pct !== null ? { name: habit.habit, pct: habit.pct, threshold: habit.threshold } : null,
      };
    });
}
