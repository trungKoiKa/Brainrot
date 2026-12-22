"use client";

// Đường từ mục tiêu năm tới mục tiêu tuần (SPEC.md mục 13.2): mỗi cấp một cột, sợi chỉ nối cha với con; rê vào một mục
// tiêu thì sáng cả đường của nó. Mọi dòng cao bằng nhau nên vị trí sợi chỉ tính được ngay, không phải đo trên màn hình.

import { Fragment, useState } from "react";
import { ItemLink } from "@/components/links/item-link";
import { isGoalDone, type Goal } from "@/lib/goals";
import { itemRef } from "@/lib/links/types";
import { LEVEL_LABEL, LEVELS, type Level } from "@/lib/period";
import { periodName, type PathNode } from "./goal-chain";

const ROW = 44;
const GUTTER = 72;

type Placed = { goal: Goal; y: number; parent: Placed | null };

/** Lá mỗi cái một dòng; cha đứng giữa các con. */
function place(roots: PathNode[]): { nodes: Placed[]; rows: number } {
  const nodes: Placed[] = [];
  let rows = 0;
  const walk = (n: PathNode, parent: Placed | null): Placed => {
    const at: Placed = { goal: n.goal, y: 0, parent };
    nodes.push(at);
    const kids = n.children.map((c) => walk(c, at));
    at.y = kids.length ? (kids[0].y + kids[kids.length - 1].y) / 2 : rows++;
    return at;
  };
  roots.forEach((r) => walk(r, null));
  return { nodes, rows };
}

function Knot({ done }: { done: boolean }) {
  return <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full border-2 bg-background ${done ? "border-primary bg-primary" : "border-thread"}`} />;
}

function Name({ goal, current }: { goal: Goal; current: boolean }) {
  const done = isGoalDone(goal);
  return (
    <span className="min-w-0 flex-1 leading-tight">
      <ItemLink to={itemRef("goal", goal.id)} title={goal.title} className={`block truncate text-sm ${done ? "text-ink-3" : current ? "font-semibold" : ""}`}>
        {goal.title}
      </ItemLink>
      <span className="text-xs text-ink-3 tabular-nums">
        {periodName(goal.level, goal.start)}
        {done && " · xong"}
      </span>
    </span>
  );
}

export function GoalPath({ roots, level }: { roots: PathNode[]; level: Level }) {
  const { nodes, rows } = place(roots);
  const cols = LEVELS.filter((l) => nodes.some((n) => n.goal.level === l));
  const height = rows * ROW;
  const [hover, setHover] = useState<string | null>(null);
  // Cả đường của mục tiêu đang rê: từ nó lên các cha, và mọi con cháu
  const above = (n: Placed | null, id: string): boolean => n !== null && (n.goal.id === id || above(n.parent, id));
  const at = nodes.find((n) => n.goal.id === hover) ?? null;
  const lit = (n: Placed) => at !== null && (above(n, at.goal.id) || above(at, n.goal.id));
  const mid = (n: Placed) => n.y * ROW + ROW / 2;

  return (
    <>
      <div className="grid max-lg:hidden" style={{ gridTemplateColumns: cols.map(() => "minmax(0,1fr)").join(` ${GUTTER}px `) }}>
        {cols.map((l, i) => (
          <Fragment key={l}>
            {i > 0 && (
              <svg width={GUTTER} height={height} aria-hidden="true" className="mt-8 overflow-visible">
                {nodes
                  .filter((n) => n.goal.level === l && n.parent)
                  // Nét xong, rồi nét đang rê, vẽ sau để nằm trên
                  .sort((a, b) => Number(lit(a)) - Number(lit(b)) || Number(isGoalDone(a.goal)) - Number(isGoalDone(b.goal)))
                  .map((n) => {
                    const [y1, y2, done] = [mid(n.parent!), mid(n), isGoalDone(n.goal)];
                    return (
                      <path
                        key={n.goal.id}
                        d={`M-12,${y1} H0 C${GUTTER * 0.55},${y1} ${GUTTER * 0.45},${y2} ${GUTTER},${y2}`}
                        fill="none"
                        stroke={lit(n) ? "var(--foreground)" : done ? "var(--primary)" : "var(--thread)"}
                        strokeWidth={lit(n) || done ? 2 : 1.5}
                      />
                    );
                  })}
              </svg>
            )}
            <div>
              <h3 className="h-8 text-sm text-ink-3">{LEVEL_LABEL[l]}</h3>
              <ul className="relative" style={{ height }}>
                {nodes
                  .filter((n) => n.goal.level === l)
                  .map((n) => {
                    const more = i < cols.length - 1 && nodes.some((c) => c.parent === n);
                    return (
                      <li
                        key={n.goal.id}
                        onPointerEnter={() => setHover(n.goal.id)}
                        onPointerLeave={() => setHover(null)}
                        onFocus={() => setHover(n.goal.id)}
                        onBlur={() => setHover(null)}
                        className={`absolute inset-x-0 flex items-center gap-2 ${more ? "pr-5" : ""}`}
                        style={{ top: n.y * ROW, height: ROW }}
                      >
                        <Knot done={isGoalDone(n.goal)} />
                        <Name goal={n.goal} current={l === level} />
                      </li>
                    );
                  })}
              </ul>
            </div>
          </Fragment>
        ))}
      </div>
      <div className="lg:hidden">
        <Tree nodes={roots} level={level} root />
      </div>
    </>
  );
}

/** Màn hẹp: cùng cây đó, thụt dần, nét chỉ rẽ từ cha xuống con. */
function Tree({ nodes, level, root = false }: { nodes: PathNode[]; level: Level; root?: boolean }) {
  return (
    <ul className={root ? "space-y-2" : "ml-1 pl-4"}>
      {nodes.map((n, i) => (
        <li key={n.goal.id} className="relative">
          {!root && (
            <>
              <span aria-hidden="true" className={`absolute top-0 -left-4 h-5.5 w-4 rounded-bl-lg border-b-[1.5px] border-l-[1.5px] ${isGoalDone(n.goal) ? "border-primary" : "border-thread"}`} />
              {i < nodes.length - 1 && <span aria-hidden="true" className="absolute inset-y-0 -left-4 border-l-[1.5px] border-thread" />}
            </>
          )}
          <div className="flex min-h-11 items-center gap-2">
            <Knot done={isGoalDone(n.goal)} />
            <Name goal={n.goal} current={n.goal.level === level} />
          </div>
          {n.children.length > 0 && <Tree nodes={n.children} level={level} />}
        </li>
      ))}
    </ul>
  );
}
