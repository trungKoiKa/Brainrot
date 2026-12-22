"use client";

// Lớp sợi chỉ của Today (DESIGN.md → Sợi chỉ): mỗi nét nối một việc với mục tiêu của nó, đo từ vị trí thật của hai nút
// thắt (`data-knot`). Chỉ vẽ liên kết có thật trong dữ liệu.

import { useLayoutEffect, useRef, useState } from "react";

export type Thread = { task: string; goal: string; done: boolean };
export type Hot = { kind: "task" | "goal"; id: string } | null;

/** Nhiều hơn số này thì chỉ vẽ sợi của dòng đang rê, để không rối. */
const MAX_VISIBLE = 8;
const TASK_R = 4;
const GOAL_R = 5;

type Path = Thread & { d: string };

/** Đường cong nối tâm hai nút thắt, tính theo góc trên trái của `box`. Nút đang ẩn (màn hẹp) thì bỏ qua. */
function measure(box: HTMLElement, threads: Thread[]): Path[] {
  const o = box.getBoundingClientRect();
  const at = (knot: string) => {
    const r = box.querySelector(`[data-knot="${knot}"]`)?.getBoundingClientRect();
    return r && r.width > 0 ? { x: r.left + r.width / 2 - o.left, y: r.top + r.height / 2 - o.top } : null;
  };
  const n = (v: number) => Math.round(v * 10) / 10;
  return threads.flatMap((t): Path[] => {
    const from = at(`task:${t.task}`);
    const to = at(`goal:${t.goal}`);
    if (!from || !to) return [];
    const [x1, x2] = [from.x + TASK_R, to.x - GOAL_R];
    return [{ ...t, d: `M${n(x1)},${n(from.y)} C${n(x1 + 46)},${n(from.y)} ${n(x2 - 46)},${n(to.y)} ${n(x2)},${n(to.y)}` }];
  });
}

/** Đặt trong khung `relative` chứa các nút thắt. `layout`: chuỗi đổi mỗi khi dòng hoặc mục tiêu đổi chỗ, để đo lại. */
export function Threads({ threads, hot, layout }: { threads: Thread[]; hot: Hot; layout: string }) {
  const [paths, setPaths] = useState<Path[]>([]);
  const svg = useRef<SVGSVGElement>(null);
  const key = JSON.stringify(threads);

  // Đo ngay sau khi danh sách đổi; đo lại khi khung đổi cỡ và khi font tải xong
  useLayoutEffect(() => {
    const box = svg.current?.parentElement; // ref của khung cha chưa gắn khi effect này chạy lần đầu
    if (!box) return;
    const update = () => {
      const next = measure(box, JSON.parse(key) as Thread[]);
      setPaths((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box);
    void document.fonts?.ready.then(update);
    return () => observer.disconnect();
  }, [key, layout]);

  const isHot = (p: Path) => hot !== null && (hot.kind === "task" ? p.task === hot.id : p.goal === hot.id);
  const anyHot = paths.some(isHot);
  const crowded = paths.length > MAX_VISIBLE;
  // Sợi đang rê vẽ sau cùng để nằm trên
  const order = [...paths].sort((a, b) => Number(isHot(a)) - Number(isHot(b)));

  return (
    <svg ref={svg} aria-hidden="true" className="pointer-events-none absolute inset-0 hidden size-full overflow-visible xl:block" fill="none" strokeLinecap="round">
      {order.map((p) => {
        const on = isHot(p);
        return (
          <g key={p.task} style={{ opacity: crowded && !on ? 0 : 1 }}>
            <path d={p.d} strokeWidth={on ? 2 : 1.5} style={{ stroke: on ? "var(--foreground)" : anyHot ? "var(--track)" : "var(--thread)" }} />
            {/* Việc xong: nét cam chạy từ việc tới mục tiêu */}
            <path
              d={p.d}
              pathLength={1}
              strokeWidth={2}
              strokeDasharray="1 2"
              className="transition-[stroke-dashoffset] duration-200 ease-out"
              style={{ stroke: "var(--primary)", strokeDashoffset: p.done ? 0 : 1.05, opacity: p.done && anyHot && !on ? 0.35 : 1 }}
            />
          </g>
        );
      })}
    </svg>
  );
}
