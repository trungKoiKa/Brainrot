"use client";

// Biểu đồ cột tự vẽ cho Dashboard: một màu, không khung, không trục Y; đỉnh cao nhất và kỳ gần nhất có số ngay trên cột.
import { useState, type ReactNode } from "react";
import { useElementSize } from "@/hooks/use-element-size";

const TOP = 20; // chỗ cho số trên cột
const BOTTOM = 22; // chỗ cho nhãn ngày
const LABEL_GAP = 58;

export function Columns<R>({
  rows,
  value,
  xLabel,
  tooltip,
  summary,
  color = "var(--primary)",
  height = 148,
  missing,
}: {
  rows: readonly R[];
  value: (r: R) => number;
  xLabel: (r: R) => string;
  tooltip: (r: R) => ReactNode;
  /** Câu tóm tắt cho trình đọc màn hình */
  summary: string;
  color?: string;
  height?: number;
  /** Kỳ không có dữ liệu (khác với số 0): vẽ một chấm nhỏ ở chân cột */
  missing?: (r: R) => boolean;
}) {
  const [ref, { width }] = useElementSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const n = rows.length;
  // Trục tối thiểu tới 4: kỳ chỉ có 1 việc không vẽ cao hết khung
  const max = Math.max(1, ...rows.map(value));
  const scale = Math.max(4, max);
  const slot = n > 0 ? width / n : 0;
  const bar = Math.max(2, Math.min(28, slot - Math.max(2, slot * 0.28)));
  const base = height - BOTTOM;
  const x = (i: number) => slot * (i + 0.5);
  const h = (v: number) => (v / scale) * (base - TOP);
  const every = Math.max(1, Math.ceil(LABEL_GAP / Math.max(slot, 1)));
  const peak = rows.findIndex((r) => value(r) === max);
  // Số trên cột: đỉnh và kỳ cuối; sát nhau quá thì chỉ giữ kỳ cuối
  const labelled = (i: number) => value(rows[i]) > 0 && (i === n - 1 || (i === peak && (n - 1 - peak) * slot > 24));

  return (
    <div ref={ref} className="relative w-full" style={{ height }} role="img" aria-label={summary}>
      {width > 0 && (
        <svg width={width} height={height} className="block overflow-visible text-xs" aria-hidden="true" onPointerLeave={() => setHover(null)}>
          <line x1={0} x2={width} y1={base + 0.5} y2={base + 0.5} style={{ stroke: "var(--track)" }} />
          {rows.map((r, i) => {
            const v = value(r);
            const top = base - h(v);
            const radius = Math.min(4, bar / 2, h(v));
            return (
              <g key={i} opacity={hover === null || hover === i ? 1 : 0.45}>
                {v > 0 ? (
                  <path
                    d={`M${x(i) - bar / 2},${base}V${top + radius}q0,${-radius} ${radius},${-radius}h${bar - 2 * radius}q${radius},0 ${radius},${radius}V${base}Z`}
                    style={{ fill: color }}
                  />
                ) : (
                  missing?.(r) && <circle cx={x(i)} cy={base - 5} r={1.5} style={{ fill: "var(--thread)" }} />
                )}
                {labelled(i) && (
                  <text x={x(i)} y={top - 6} textAnchor="middle" className="font-semibold tabular-nums" style={{ fill: "var(--foreground)" }}>
                    {v}
                  </text>
                )}
                {(n - 1 - i) % every === 0 && (
                  <text x={x(i)} y={base + 16} textAnchor={i === n - 1 && slot < 30 ? "end" : "middle"} dx={i === n - 1 && slot < 30 ? slot / 2 : 0} style={{ fill: "var(--ink-3)" }}>
                    {xLabel(r)}
                  </text>
                )}
                <rect x={slot * i} y={0} width={slot} height={height} fill="transparent" onPointerEnter={() => setHover(i)} />
              </g>
            );
          })}
        </svg>
      )}
      {hover !== null && rows[hover] && (
        <div
          className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-xl bg-raised px-3 py-2 text-xs whitespace-nowrap shadow-md ring-1 ring-foreground/10"
          style={{ left: Math.min(Math.max(x(hover), 72), Math.max(72, width - 72)) }}
        >
          {tooltip(rows[hover])}
        </div>
      )}
    </div>
  );
}
