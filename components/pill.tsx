// Nhãn của một dòng (DESIGN.md → Nhãn). Chỉ quá hạn, trễ và hạn hôm nay có nền màu; dự án, ưu tiên, trạng thái khác là chữ thường.
import type { ReactNode } from "react";

type Tone = "warning" | "danger" | "success" | "primary" | "muted";

/** Nhãn chữ thường: dự án, lĩnh vực, mức hiểu, ưu tiên. */
export function Pill({ children, className = "" }: { /** Bỏ (thời nhãn có màu riêng) */ color?: string; dot?: boolean; children: ReactNode; className?: string }) {
  return <span className={`text-[0.8125rem] whitespace-nowrap text-ink-3 ${className}`}>{children}</span>;
}

/** Trạng thái: `danger` quá hạn hoặc hạn hôm nay, `warning` trễ lịch; các mức còn lại chỉ là chữ. */
export function StatusPill({ tone, children }: { tone: Tone; children: ReactNode }) {
  if (tone !== "danger" && tone !== "warning") return <Pill>{children}</Pill>;
  const color = tone === "danger" ? "text-danger bg-danger-soft" : "text-foreground bg-surface-muted";
  return <span className={`rounded-full px-2 py-0.5 text-[0.8125rem] font-medium whitespace-nowrap tabular-nums ${color}`}>{children}</span>;
}

/** Tên dự án; không có dự án thì không vẽ gì. */
export function ProjectPill({ project }: { project: string | null; projects?: readonly string[] }) {
  return project ? <Pill>{project}</Pill> : null;
}
