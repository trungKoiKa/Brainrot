// Dòng tóm tắt đầu trang (DESIGN.md): vài con số trên một dòng chữ, không ô, không khung.
import type { ReactNode } from "react";

export type ReadoutItem = {
  label: string;
  value: ReactNode;
  /** Chú thích, hiện khi rê chuột */
  note?: ReactNode;
  accent?: boolean;
};

export function Readouts({ items, className = "" }: { items: ReadoutItem[]; className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground ${className}`}>
      {items.map((it) => (
        <li key={it.label} title={typeof it.note === "string" ? it.note : undefined} className="whitespace-nowrap">
          {it.label} <strong className={`font-semibold tabular-nums ${it.accent ? "text-primary" : "text-foreground"}`}>{it.value}</strong>
        </li>
      ))}
    </ul>
  );
}
