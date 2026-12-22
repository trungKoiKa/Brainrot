// Kỳ con trên Goal (SPEC.md mục 5.3): quý trong Năm, tháng trong Quý. Tên kỳ mở kỳ đó, tên mục tiêu mở mục tiêu.

import Link from "next/link";
import { ItemLink } from "@/components/links/item-link";
import { goalCounts, isGoalDone, type Goal } from "@/lib/goals";
import { itemRef } from "@/lib/links/types";
import { goalsHref, periodLabel, type Period } from "@/lib/period";

export function ChildCard({ period, goals, monthGoals, current }: { period: Period; goals: Goal[]; monthGoals: number; current: boolean }) {
  const c = goalCounts(goals);
  const priority = goals.filter((g) => g.type === "Ưu tiên" && g.title.trim());
  return (
    <section className={`min-w-0 border-t-2 pt-3 ${current ? "border-primary" : "border-line"}`}>
      <h3>
        <Link href={goalsHref(period)} className={`font-semibold tabular-nums underline-offset-4 hover:underline ${current ? "text-primary" : ""}`}>
          {periodLabel(period)}
        </Link>
      </h3>
      <p className="text-sm text-ink-3 tabular-nums">
        {c.total === 0 ? "chưa có mục tiêu" : `${c.completed}/${c.total} mục tiêu xong`}
        {monthGoals > 0 && ` · +${monthGoals} mục tiêu ở các tháng`}
      </p>
      {priority.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm">
          {priority.map((g) => (
            <li key={g.id} className="flex">
              <ItemLink to={itemRef("goal", g.id)} title={g.title} className={`truncate ${isGoalDone(g) ? "text-ink-3" : ""}`}>
                {g.title}
              </ItemLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
